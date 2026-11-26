@file:OptIn(ExperimentalSerializationApi::class)

package aggbench.collektive.network

import it.unibo.collektive.aggregate.alignment.Path
import it.unibo.collektive.aggregate.api.DataSharingMethod
import it.unibo.collektive.aggregate.api.Serialize
import it.unibo.collektive.networking.NeighborsData
import it.unibo.collektive.networking.OutboundEnvelope
import it.unibo.collektive.networking.SerializedMessage
import it.unibo.collektive.networking.SerializedMessageFactory
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.cbor.Cbor

/**
 * Collektive's production wire format: the [SerializedMessage] envelope, CBOR-encoded with CBOR values,
 * indexed by the serializable paths of the performance profile in use.
 */
class CborMessaging : Messaging<ByteArray> {
    private val messageFactory = SerializedMessageFactory<Int, Any?>(Cbor)
    private val messageSerializer = SerializedMessage.serializer(Int.serializer())

    override val inMemory = false

    /** The serialized message [envelope] holds for [receiver]. */
    fun message(
        envelope: OutboundEnvelope<Int>,
        receiver: Int,
    ): SerializedMessage<Int> = envelope.prepareMessageFor(receiver, messageFactory) as SerializedMessage<Int>

    /** Bytes of [message] on the wire, sender included. */
    fun encode(message: SerializedMessage<Int>): ByteArray = Cbor.encodeToByteArray(messageSerializer, message)

    /** The whole message goes through the wire, paths included, as it would between real devices. */
    override fun prepare(
        envelope: OutboundEnvelope<Int>,
        receiver: Int,
    ): SharedData<ByteArray> = Cbor.decodeFromByteArray(messageSerializer, encode(message(envelope, receiver))).sharedData

    override fun inbound(inbox: Map<Int, SharedData<ByteArray>>): NeighborsData<Int> = CborNeighborsData(inbox)
}

private class CborNeighborsData(
    private val inbox: Map<Int, SharedData<ByteArray>>,
) : NeighborsData<Int> {
    override val neighbors: Set<Int> get() = inbox.keys

    override fun <Value> dataAt(
        path: Path,
        dataSharingMethod: DataSharingMethod<Value>,
    ): Map<Int, Value> {
        check(dataSharingMethod is Serialize<Value>) { "values received over the wire must be serializable" }
        return buildMap {
            inbox.forEach { (neighbor, data) ->
                data[path]?.let { bytes -> put(neighbor, Cbor.decodeFromByteArray(dataSharingMethod.serializer, bytes)) }
            }
        }
    }
}
