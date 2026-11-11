package aggbench.scafi2.comm

import aggbench.scafi2.programs.ScafiIncarnation._

class ExportCodecSuite extends munit.FunSuite {
  private def bytes(values: Int*): Seq[Byte] = values.map(_.toByte)

  test("encodes the sender, the entry count and a root value") {
    val encoded = ExportCodec.encode(sender = 3, factory.createExport(factory.emptyPath() -> 2.5))

    assertEquals(
      encoded.toSeq,
      bytes(0, 0, 0, 3) ++ bytes(0, 1) ++ bytes(0, 0) ++ bytes(1, 0x40, 4, 0, 0, 0, 0, 0, 0)
    )
  }

  test("encodes path slots from the root to the leaf") {
    val path = factory.path(Scope("g"), Rep(2))
    val encoded = ExportCodec.encode(sender = 0, factory.createExport(path -> true))

    assertEquals(
      encoded.toSeq,
      bytes(0, 0, 0, 0) ++ bytes(0, 1) ++ bytes(0, 2) ++
        bytes(5, 3, 0, 1, 'g') ++ bytes(2, 0, 0, 0, 2) ++
        bytes(2, 1)
    )
  }

  test("encodes integers as numbers, like Scala.js represents them") {
    val asInt = ExportCodec.encode(sender = 0, factory.createExport(factory.emptyPath() -> 7))
    val asDouble = ExportCodec.encode(sender = 0, factory.createExport(factory.emptyPath() -> 7.0))

    assertEquals(asInt.toSeq, asDouble.toSeq)
  }

  test("encodes function call slots with their function identifier") {
    val path = factory.path(FunCall[Double](1, "f"), FoldHood[Double](0), Nbr[Double](4))
    val encoded = ExportCodec.encode(sender = 0, factory.createExport(path -> 0.0))

    val funCall = bytes(3, 0, 0, 0, 1) ++ bytes(3, 0, 1, 'f')
    val foldHood = bytes(4, 0, 0, 0, 0)
    val nbr = bytes(1, 0, 0, 0, 4)
    assertEquals(encoded.drop(8).dropRight(9).toSeq, funCall ++ foldHood ++ nbr)
  }

  test("encodes every component of a vector of doubles") {
    val encoded =
      ExportCodec.encode(sender = 0, factory.createExport(factory.emptyPath() -> Array(1.0, 2.0)))

    assertEquals(
      encoded.drop(8).toSeq,
      bytes(4, 0, 0, 0, 2) ++ encodedDouble(1.0) ++ encodedDouble(2.0)
    )
  }

  test("rejects values without a wire encoding") {
    intercept[IllegalArgumentException] {
      ExportCodec.encode(sender = 0, factory.createExport(factory.emptyPath() -> List(1)))
    }
  }

  private def encodedDouble(value: Double): Seq[Byte] = {
    val bits = java.lang.Double.doubleToLongBits(value)
    (56 to 0 by -8).map(shift => (bits >>> shift).toByte)
  }
}
