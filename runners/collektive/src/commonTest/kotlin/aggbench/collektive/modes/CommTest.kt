package aggbench.collektive.modes

import aggbench.collektive.Fixture
import aggbench.collektive.alignment.DepthRecordingProfile
import aggbench.collektive.alignment.Profile
import aggbench.collektive.network.CborMessaging
import aggbench.collektive.network.Network
import aggbench.collektive.output.NodeTraffic
import aggbench.collektive.programs.Program
import aggbench.collektive.sensors.sensors
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import it.unibo.collektive.aggregate.api.exchange
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

class CommTest {
    private val warmupRounds = 3
    private val serializableProfiles = Profile.entries.filter(Profile::serializable)

    private fun traffic(
        fixture: Fixture,
        benchmark: Benchmark,
        params: Params = Params(),
        rounds: Int = warmupRounds,
        profile: Profile = Profile.DEPLOYMENT_CRYPTO,
    ): List<NodeTraffic> = fixture.scenario(benchmark, params, profile).comm(rounds).nodes

    @Test
    fun namesTheWireFormatAfterTheProfile() {
        val scenarios = serializableProfiles.map { profile -> Fixture.LINE.scenario(Benchmark.NBR_MIN, profile = profile) }
        val formats = scenarios.map { scenario -> scenario.comm(warmupRounds).wireFormat }
        assertEquals(serializableProfiles.map { "collektive-cbor-${it.id}" }, formats)
    }

    @Test
    fun serializesTheMessagesOfEveryProfile() {
        val profilesSendingEmptyMessages =
            serializableProfiles.filterNot { profile ->
                traffic(Fixture.K_REGULAR, Benchmark.CHANNEL, profile = profile).all { node -> node.bytesTo.all { it > 0 } }
            }
        assertEquals(emptyList(), profilesSendingEmptyMessages)
    }

    @Test
    fun measuresTheSameStructureWithEveryProfile() {
        val structures =
            serializableProfiles.map { profile ->
                traffic(Fixture.LINE, Benchmark.CALL_DEPTH, Params(depth = 5), profile = profile).map { it.entries to it.maxDepth }
            }
        assertTrue(structures.all { it == structures.first() }, "$structures")
    }

    @Test
    fun refusesProfilesThatCannotSerializeTheirMessages() {
        val scenario = Fixture.LINE.scenario(Benchmark.NBR_MIN, profile = Profile.SIMULATION)
        assertFailsWith<IllegalArgumentException> { scenario.comm(warmupRounds) }
    }

    @Test
    fun describesTheMessageSentToEveryNeighbor() {
        val nodes = traffic(Fixture.K_REGULAR, Benchmark.NBR_MIN)
        val neighbors = Fixture.K_REGULAR.topology.neighbors
        val degrees = neighbors.map { it.size }
        assertEquals(degrees, nodes.map { it.bytesTo.size })
        assertTrue(nodes.all { node -> node.entries == 1 && node.broadcastable && node.bytesTo.all { it > 0 } })
    }

    @Test
    fun countsOneEntryPerAlignedExchange() {
        val width = 4
        assertTrue(traffic(Fixture.LINE, Benchmark.COMM_WIDTH, Params(width = width)).all { it.entries == width })
    }

    @Test
    fun measuresAlignmentPathsInTokens() {
        fun depthOf(depth: Int) = traffic(Fixture.LINE, Benchmark.CALL_DEPTH, Params(depth = depth)).maxOf { it.maxDepth ?: 0 }
        val tokensPerLevel = depthOf(2) - depthOf(1)
        assertTrue(tokensPerLevel > 0)
        assertEquals(4 * tokensPerLevel, depthOf(5) - depthOf(1))
    }

    @Test
    fun sendsTheWholePayloadVector() {
        fun bytesOf(length: Int) = traffic(Fixture.LINE, Benchmark.VECTOR_PAYLOAD, Params(payloadLength = length)).first().bytesTo.first()
        assertTrue(bytesOf(64) - bytesOf(1) >= 63 * Double.SIZE_BYTES)
    }

    @Test
    fun describesTheBroadcastOfDevicesWithoutNeighbors() {
        val nodes = traffic(Fixture.ISOLATED, Benchmark.NBR_MIN)
        assertTrue(nodes.all { node -> node.entries == 1 && node.bytesTo.isEmpty() && node.broadcastable })
    }

    @Test
    fun reportsNoTrafficBeforeTheFirstRound() {
        val nodes = traffic(Fixture.LINE, Benchmark.NBR_MIN, rounds = 0)
        val silent = { neighbors: List<Int> -> NodeTraffic(0, 0, neighbors.map { 0 }, broadcastable = true) }
        val neighbors = Fixture.LINE.topology.neighbors
        val expected = neighbors.map(silent)
        assertEquals(expected, nodes)
    }

    @Test
    fun detectsMessagesThatDifferPerNeighbor() {
        val topology = Fixture.LINE.topology
        val identifierOfEachNeighbor: Program = { _ ->
            exchange(localId.toDouble()) { field -> field.map { (neighbor, _) -> neighbor.toDouble() } }.local.value
        }
        val wire = CborMessaging()
        val alignment = DepthRecordingProfile(Profile.DEPLOYMENT_FAST.performanceProfile)
        val network = Network(topology, identifierOfEachNeighbor, topology.sensors(1), wire, alignment)
        repeat(warmupRounds) { network.step() }
        val nodes = network.traffic(wire, alignment)
        assertTrue(nodes.filter { it.bytesTo.size > 1 }.none { it.broadcastable })
    }
}
