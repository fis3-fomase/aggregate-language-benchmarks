package aggbench.collektive.alignment

import it.unibo.collektive.aggregate.alignment.PerformanceProfile

/**
 * Performance profiles the runner exposes (runner contract, §1.1): how Collektive represents and hashes
 * alignment paths, one of the trade-offs it asks its users to choose explicitly.
 */
enum class Profile(
    /** The Collektive profile building the alignment stacks of every round. */
    val performanceProfile: PerformanceProfile,
    /** Whether the paths can be serialized, hence whether messages can go over the wire. */
    val serializable: Boolean,
) {
    /** Token lists as paths: the fastest, but they never leave the process. */
    SIMULATION(PerformanceProfile.ForSimulation, serializable = false),

    /** Keccak-512 digest of the whole token list. */
    DEPLOYMENT_CRYPTO(PerformanceProfile.ForDeployment.WithCryptographicPaths(), serializable = true),

    /** XXHash32 digest of the whole token list. */
    DEPLOYMENT_FAST(PerformanceProfile.ForDeployment.Fast(), serializable = true),

    /** One Murmur3-128 hash per nesting level instead of the token list. */
    LOW_MEMORY_FAST(PerformanceProfile.ForDeployment.LowMemory.Fast, serializable = true),

    /** One XXHash32 hash per nesting level, avoiding the 64-bit arithmetic that is slow on Kotlin/JS. */
    LOW_MEMORY_JS(PerformanceProfile.ForDeployment.LowMemory.JsFriendly, serializable = true),
    ;

    /** Identifier used on the command line and in `targets.toml`. */
    val id: String get() = name.lowercase().replace('_', '-')

    companion object {
        /**
         * The profile used when none is requested, declared `default` in `targets.toml`: languages are compared on
         * the paths Collektive deploys over a real network, which every mode (communication included) can measure.
         */
        val DEFAULT = DEPLOYMENT_CRYPTO
    }
}
