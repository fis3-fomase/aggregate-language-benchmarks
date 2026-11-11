package aggbench.collektive.network

import it.unibo.collektive.networking.NeighborsData
import it.unibo.collektive.networking.OutboundEnvelope
import it.unibo.collektive.path.Path
import it.unibo.collektive.path.PathFactory

/** Shared data a device sends to one neighbor, indexed by alignment path. */
typealias SharedData<Payload> = Map<Path, Payload>

/** How messages are encoded and delivered between devices. */
interface Messaging<Payload> {
    /** Whether values travel as in-memory references rather than serialized bytes. */
    val inMemory: Boolean

    /** Factory of the alignment paths used to index shared data. */
    val pathFactory: PathFactory

    /** Extracts from [envelope] the data destined to [receiver]. */
    fun prepare(
        envelope: OutboundEnvelope<Int>,
        receiver: Int,
    ): SharedData<Payload>

    /** Exposes the data received from each neighbor to the aggregate runtime. */
    fun inbound(inbox: Map<Int, SharedData<Payload>>): NeighborsData<Int>
}
