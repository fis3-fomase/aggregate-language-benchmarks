package aggbench.collektive.alignment

import it.unibo.collektive.aggregate.alignment.Path
import it.unibo.collektive.aggregate.alignment.PerformanceProfile
import it.unibo.collektive.aggregate.alignment.Stack

/**
 * Builds the stacks of [delegate], recording how many alignment tokens each path they hand out is made of.
 * Hashed paths no longer expose their tokens, while wrapping the stack leaves the paths (hence the bytes) unchanged.
 */
class DepthRecordingProfile(
    private val delegate: PerformanceProfile,
) : PerformanceProfile {
    private val depths = mutableMapOf<Path, Int>()

    override fun invoke(): Stack = DepthRecordingStack(delegate())

    /** Number of alignment tokens of a [path] handed out by the stacks of this profile. */
    fun depthOf(path: Path): Int = depths.getValue(path)

    private inner class DepthRecordingStack(
        private val delegate: Stack,
    ) : Stack {
        private var depth = 0

        override fun currentPath(): Path = delegate.currentPath().also { depths[it] = depth }

        override fun alignRaw(token: Any?) {
            delegate.alignRaw(token)
            depth++
        }

        override fun dealign() {
            delegate.dealign()
            depth--
        }
    }
}
