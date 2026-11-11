package aggbench.collektive.programs

import aggbench.collektive.sensors.Sensors
import it.unibo.collektive.aggregate.api.Aggregate
import it.unibo.collektive.aggregate.api.share
import it.unibo.collektive.aggregate.values
import it.unibo.collektive.stdlib.collapse.min
import kotlin.Double.Companion.POSITIVE_INFINITY
import kotlin.math.min

private const val CHANNEL_WIDTH = 0.5

/** Weighted distance from the closest source. */
fun Aggregate<Int>.gradient(sensors: Sensors): Double = metric(sensors.isSource, sensors)

/** 1 on the devices lying, up to [CHANNEL_WIDTH], on a shortest path between sources and targets; 0 elsewhere. */
fun Aggregate<Int>.channel(sensors: Sensors): Double {
    val toSource = alignedOn("g_src") { metric(sensors.isSource, sensors) }
    val toTarget = alignedOn("g_dst") { metric(sensors.isTarget, sensors) }
    val sourceDistanceAtTarget = if (sensors.isTarget) toSource else POSITIVE_INFINITY
    val between =
        alignedOn("g_bet") {
            share(POSITIVE_INFINITY) { known -> min(sourceDistanceAtTarget, known.all.values.min()) }
        }
    return if (between.isFinite() && toSource + toTarget <= between + CHANNEL_WIDTH) 1.0 else 0.0
}

private fun Aggregate<Int>.metric(
    isSource: Boolean,
    sensors: Sensors,
): Double =
    share(POSITIVE_INFINITY) { distances ->
        // Computed outside the branch: Collektive restricts the fields used inside a branch
        // to the neighbors that took the same branch.
        val throughNeighbors =
            distances.neighbors.sequence
                .map { (neighbor, distance) -> distance + sensors.weightTo(neighbor) }
                .minOrNull() ?: POSITIVE_INFINITY
        if (isSource) 0.0 else throughNeighbors
    }
