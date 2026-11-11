package aggbench.scafi3

import java.nio.file.{Files, Path}

object TextFiles:
  def read(path: String): String = Files.readString(Path.of(path))
