package aggbench.collektive.programs

import it.unibo.collektive.aggregate.api.Aggregate

private const val NESTING_KEY = "d"

/** Neighborhood minimum of the identifier computed inside [depth] nested alignment scopes, plus [depth]. */
fun Aggregate<Int>.callDepth(depth: Int): Double = nested(depth, localId.toDouble())

private fun Aggregate<Int>.nested(
    depth: Int,
    value: Double,
): Double =
    if (depth <= 1) {
        minAround(value) + 1
    } else {
        alignedOn(NESTING_KEY) { nested(depth - 1, value) } + 1
    }
