package aggbench.collektive.programs

import it.unibo.collektive.aggregate.api.Aggregate
import it.unibo.collektive.aggregate.api.neighboring
import it.unibo.collektive.aggregate.values

/** Component-wise sum of the [payload] vectors of the device and its neighbors: first plus last component. */
fun Aggregate<Int>.vectorPayload(payload: DoubleArray): Double {
    val vectors = neighboring(payload).all.values.list
    val sum = DoubleArray(payload.size) { component -> vectors.sumOf { it[component] } }
    return sum.first() + sum.last()
}
