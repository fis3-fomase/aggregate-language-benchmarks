package aggbench.scafi2.platform

import java.nio.charset.StandardCharsets
import java.nio.file.{Files, Paths}

object HostFiles {
  def readText(path: String): String =
    new String(Files.readAllBytes(Paths.get(path)), StandardCharsets.UTF_8)
}
