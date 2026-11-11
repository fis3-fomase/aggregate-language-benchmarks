package aggbench.collektive.programs

import it.unibo.collektive.aggregate.api.Aggregate

/**
 * Neighborhood minimum of the identifier among the devices of the same partition (identifier modulo [branches]),
 * separated by `ceil(log2(branches))` nested branches.
 */
fun Aggregate<Int>.domainBranch(branches: Int): Double =
    tree(level = bitLength(branches - 1), partition = localId % branches, value = localId.toDouble())

/** Both arms intentionally run the same code: only the branch alignment separates the partitions. */
private fun Aggregate<Int>.tree(
    level: Int,
    partition: Int,
    value: Double,
): Double =
    when {
        level == 0 -> minAround(value)
        partition.hasBit(level - 1) -> tree(level - 1, partition, value)
        else -> tree(level - 1, partition, value)
    }

private fun bitLength(value: Int): Int = Int.SIZE_BITS - value.countLeadingZeroBits()

private fun Int.hasBit(index: Int): Boolean = (this shr index) and 1 == 1
