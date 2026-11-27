package aggbench.collektive.alignment

import kotlin.test.Test
import kotlin.test.assertEquals

class ProfileTest {
    @Test
    fun keepsTheIdentifiersOfTheContract() {
        val ids = listOf("simulation", "deployment-crypto", "deployment-fast", "low-memory-fast", "low-memory-js")
        assertEquals(ids, Profile.entries.map(Profile::id))
    }

    @Test
    fun defaultsToTheCryptographicDeploymentProfile() = assertEquals(Profile.DEPLOYMENT_CRYPTO, Profile.DEFAULT)

    @Test
    fun serializesTheMessagesOfEveryDeploymentProfile() {
        assertEquals(listOf(Profile.SIMULATION), Profile.entries.filterNot(Profile::serializable))
    }
}
