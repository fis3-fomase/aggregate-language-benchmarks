package aggbench.protelis.modes

import aggbench.protelis.Fixture
import aggbench.protelis.output.NodeTraffic
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class CommTest {
    private val warmupRounds = 3

    private fun traffic(
        fixture: Fixture,
        benchmark: Benchmark,
        params: Params = Params(),
        rounds: Int = warmupRounds,
    ): List<NodeTraffic> = fixture.scenario(benchmark, params).comm(rounds).nodes

    @Test
    fun namesTheWireFormat() {
        val output = Fixture.LINE.scenario(Benchmark.NBR_MIN).comm(warmupRounds)
        assertEquals("protelis-java-serialization", output.wireFormat)
    }

    @Test
    fun describesTheMessageSentToEveryNeighbor() {
        val nodes = traffic(Fixture.K_REGULAR, Benchmark.NBR_MIN)
        val degrees =
            Fixture.K_REGULAR.topology.neighbors
                .map { it.size }
        assertEquals(degrees, nodes.map { it.bytesTo.size })
        assertTrue(nodes.all { node -> node.entries == 1 && node.broadcastable && node.bytesTo.all { it > 0 } })
    }

    @Test
    fun countsOneEntryPerAlignedExchange() {
        val width = 4
        assertTrue(traffic(Fixture.LINE, Benchmark.COMM_WIDTH, Params(width = width)).all { it.entries == width })
    }

    @Test
    fun measuresAlignmentPathsInFrames() {
        fun depthOf(depth: Int) = traffic(Fixture.LINE, Benchmark.CALL_DEPTH, Params(depth = depth)).maxOf { it.maxDepth ?: 0 }
        val framesPerLevel = depthOf(2) - depthOf(1)
        assertTrue(framesPerLevel > 0)
        assertEquals(4 * framesPerLevel, depthOf(5) - depthOf(1))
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
        val expected =
            Fixture.LINE.topology.neighbors
                .map { neighbors -> NodeTraffic(0, 0, neighbors.map { 0 }, broadcastable = true) }
        assertEquals(expected, nodes)
    }
}
