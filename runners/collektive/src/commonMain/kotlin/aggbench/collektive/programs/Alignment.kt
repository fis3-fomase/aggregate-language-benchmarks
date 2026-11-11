package aggbench.collektive.programs

import it.unibo.collektive.aggregate.api.Aggregate

private const val NESTING_KEY = "d"
private const val WIDTH_STRIDE = 100

/** Neighborhood minimum of the identifier computed inside [depth] nested alignment scopes, plus [depth]. */
fun Aggregate<Int>.callDepth(depth: Int): Double = nested(depth, localId.toDouble())

/** Sum of [width] neighborhood minima, each exchanged under its own alignment key. */
fun Aggregate<Int>.commWidth(width: Int): Double =
    (0 until width).sumOf { key ->
        alignedOn(key) { minAround((localId * WIDTH_STRIDE + key).toDouble()) }
    }

private fun Aggregate<Int>.nested(
    depth: Int,
    value: Double,
): Double =
    if (depth <= 1) {
        minAround(value) + 1
    } else {
        alignedOn(NESTING_KEY) { nested(depth - 1, value) } + 1
    }
