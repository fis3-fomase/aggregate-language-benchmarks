package aggbench.protelis.programs

import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import org.protelis.lang.ProtelisLoader
import org.protelis.lang.datatype.DatatypeFactory
import org.protelis.lang.datatype.Tuple
import org.protelis.vm.ProtelisProgram

/** Pre-computed structural parameters exposed to the Protelis programs. */
class ProgramParams(
    val depth: Int,
    val widthKeys: Tuple,
    val branches: Int,
) {
    companion object {
        fun from(params: Params): ProgramParams =
            ProgramParams(
                depth = params.depth,
                widthKeys = DatatypeFactory.createTuple(*Array<Any>(params.width) { key -> key.toDouble() }),
                branches = params.branches,
            )
    }
}

/** Bit manipulation helpers imported by `domain_branch.pt` (Protelis has no bitwise operators). */
object BitOps {
    /** Depth `ceil(log2(branches))` of the binary branch tree separating [branches] domains. */
    @JvmStatic
    fun branchLevels(branches: Number): Int = Int.SIZE_BITS - (branches.toInt() - 1).countLeadingZeroBits()

    /** Whether bit [index] of [partition] is set. */
    @JvmStatic
    fun hasBit(
        partition: Number,
        index: Number,
    ): Boolean = ((partition.toInt() shr index.toInt()) and 1) == 1
}

/** Parses the `.pt` classpath module implementing [benchmark]. */
fun loadProgram(benchmark: Benchmark): ProtelisProgram = ProtelisLoader.parse("aggbench:${benchmark.id}")
