package aggbench.scafi3

class ParamsSuite extends munit.FunSuite:
  test("an empty object yields the defaults"):
    assertEquals(
      Params.fromJson("{}"),
      Right(Params(depth = 8, width = 4, branches = 4, payloadLen = 1)),
    )

  test("reads every parameter by its contract name"):
    assertEquals(
      Params.fromJson("""{"depth": 2, "width": 3, "branches": 5, "payload_len": 64}"""),
      Right(Params(depth = 2, width = 3, branches = 5, payloadLen = 64)),
    )

  test("clamps values lower than one to one"):
    assertEquals(
      Params.fromJson("""{"depth": 0, "width": -3}"""),
      Right(Params(depth = 1, width = 1)),
    )

  test("rejects unknown keys"):
    assert(Params.fromJson("""{"depht": 2}""").isLeft)

  test("rejects malformed json and non-objects"):
    assert(Params.fromJson("""{"depth": """).isLeft)
    assert(Params.fromJson("[1, 2]").isLeft)
    assert(Params.fromJson("""{"depth": "deep"}""").isLeft)

  test("branch levels are the depth of the binary tree separating the domains"):
    assertEquals(
      Seq(1, 2, 3, 4, 5, 8, 9).map(b => Params(branches = b).branchLevels),
      Seq(0, 1, 2, 2, 3, 3, 4),
    )
