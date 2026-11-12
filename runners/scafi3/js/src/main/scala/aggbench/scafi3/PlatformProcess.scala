package aggbench.scafi3

import scala.annotation.unused
import scala.scalajs.js
import scala.scalajs.js.annotation.JSGlobal

/** Scala.js passes no arguments to `main`: Node.js keeps them in `process.argv`. */
object PlatformProcess:
  private val NodeAndScript = 2

  def arguments(@unused mainArguments: Array[String]): Seq[String] =
    NodeProcess.argv.toSeq.drop(NodeAndScript)

  /** Lets Node.js exit on its own once stdout is flushed. */
  def exit(code: Int): Unit = NodeProcess.exitCode = code

  @js.native
  @JSGlobal("process")
  private object NodeProcess extends js.Object:
    val argv: js.Array[String] = js.native
    var exitCode: Int = js.native
