package aggbench.protelis.network

import gnu.trove.list.TIntList
import gnu.trove.stack.TIntStack
import org.protelis.vm.CodePath
import org.protelis.vm.CodePathFactory

/** Creates paths with [delegate], remembering how many call-stack frames each path was made of. */
class FrameCountingCodePathFactory(
    private val delegate: CodePathFactory,
) : CodePathFactory {
    private val depths = HashMap<CodePath, Int>()

    override fun createCodePath(
        callStackIdentifiers: TIntList,
        callStackSizes: TIntStack,
    ): CodePath =
        delegate.createCodePath(callStackIdentifiers, callStackSizes).also { path ->
            depths[path] = callStackSizes.size()
        }

    /** Number of alignment frames of a [path] created by this factory. */
    fun depthOf(path: CodePath): Int = depths.getValue(path)

    companion object {
        private const val serialVersionUID: Long = 1L
    }
}
