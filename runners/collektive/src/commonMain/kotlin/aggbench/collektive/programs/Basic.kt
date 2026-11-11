package aggbench.collektive.programs

import it.unibo.collektive.aggregate.api.Aggregate
import it.unibo.collektive.aggregate.api.neighboring
import it.unibo.collektive.aggregate.values
import it.unibo.collektive.stdlib.collapse.min

/** Number of rounds executed so far. */
fun Aggregate<Int>.stateCounter(): Double = evolve(0) { rounds -> rounds + 1 }.toDouble()

/** Smallest identifier among the device and its neighbors. */
fun Aggregate<Int>.nbrMin(): Double = minAround(localId.toDouble())

/** Smallest [value] observed on the device and its aligned neighbors. */
internal fun Aggregate<Int>.minAround(value: Double): Double = neighboring(value).all.values.min()
