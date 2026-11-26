package aggbench.collektive.alignment

import kotlin.test.Test
import kotlin.test.assertEquals

class DepthRecordingProfileTest {
    private val profile = Profile.DEPLOYMENT_FAST.performanceProfile

    @Test
    fun recordsTheNumberOfTokensOfEveryPath() {
        val recorder = DepthRecordingProfile(profile)
        val stack = recorder()
        val root = stack.currentPath()
        stack.alignRaw("a")
        stack.alignRaw(1)
        val nested = stack.currentPath()
        stack.dealign()
        val sibling = stack.currentPath()
        assertEquals(listOf(0, 2, 1), listOf(root, nested, sibling).map(recorder::depthOf))
    }

    @Test
    fun handsOutThePathsOfTheDecoratedProfile() {
        val recorded = DepthRecordingProfile(profile)().apply { alignRaw("a") }.currentPath()
        val original = profile().apply { alignRaw("a") }.currentPath()
        assertEquals(original, recorded)
    }
}
