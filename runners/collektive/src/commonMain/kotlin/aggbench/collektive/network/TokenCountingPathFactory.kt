package aggbench.collektive.network

import it.unibo.collektive.path.Path
import it.unibo.collektive.path.PathFactory

/** Creates paths with [delegate], remembering how many alignment tokens each path was made of. */
class TokenCountingPathFactory(
    private val delegate: PathFactory,
) : PathFactory {
    private val tokenCounts = mutableMapOf<Path, Int>()

    override fun invoke(tokens: List<Any?>): Path = delegate(tokens).also { tokenCounts[it] = tokens.size }

    /** Number of tokens of a [path] created by this factory. */
    fun tokenCountOf(path: Path): Int = tokenCounts.getValue(path)
}
