package aggbench.collektive.network

import it.unibo.collektive.aggregate.alignment.Path
import it.unibo.collektive.aggregate.api.DataSharingMethod
import it.unibo.collektive.networking.InMemoryMessageFactory
import it.unibo.collektive.networking.NeighborsData
import it.unibo.collektive.networking.OutboundEnvelope

/** Cheapest delivery offered by Collektive: values and paths are shared by reference. */
object InMemoryMessaging : Messaging<Any?> {
    private val messageFactory = InMemoryMessageFactory<Int>()

    override val inMemory = true

    override fun prepare(
        envelope: OutboundEnvelope<Int>,
        receiver: Int,
    ): SharedData<Any?> = envelope.prepareMessageFor(receiver, messageFactory).sharedData

    override fun inbound(inbox: Map<Int, SharedData<Any?>>): NeighborsData<Int> = InMemoryNeighborsData(inbox)
}

private class InMemoryNeighborsData(
    private val inbox: Map<Int, SharedData<Any?>>,
) : NeighborsData<Int> {
    override val neighbors: Set<Int> get() = inbox.keys

    override fun <Value> dataAt(
        path: Path,
        dataSharingMethod: DataSharingMethod<Value>,
    ): Map<Int, Value> =
        buildMap {
            inbox.forEach { (neighbor, data) ->
                if (path in data) {
                    @Suppress("UNCHECKED_CAST")
                    put(neighbor, data[path] as Value)
                }
            }
        }
}
