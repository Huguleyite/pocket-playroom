"use strict";

// S is the source, R and 2 are the receivers, and ! is a protected terminal.
// Repeated letters form a relay. Lowercase relays start dark.
const expansionBoards = [
  // Traffic Control
  ["Borrowed lane", "Clear a lane for the other row before closing the circuit.", 7, [
    "SABCCDE", "FgHHjKE", "L..mmKn", "L.PP.qR", "....tuu"
  ], "LPt"],
  ["Three-way crossing", "Line up the coupled rails without closing off the receiver.", 8, [
    "aa..BC.", ".d.eBC.", "Fd.GGhR", "F.JJKL.", "SMnnKLp"
  ], "BCdeF"],
  ["Passing room", "Leave room for the return route as you slide the upper rows.", 9, [
    "ab..CDS", "a...eFg", "Rhh.eFg", "jkklmNp", "QQTlmup"
  ], "abeFQu"],
  ["Two steps ahead", "Make room in one lane before shifting the next.", 10, [
    "AAbCDeR", "FgbhjeK", "Fg..LMK", "S..nL.p", ".qtUUVV"
  ], "LMnpqUV"],
  ["On the same side", "Find the positions where two moving rows can carry the same signal.", 11, [
    "AbbCD..", "eFFC..S", "e..ghJK", ".l.MnPK", "RlqqTPU"
  ], "bCDeFqTU"],
  ["Rail yard", "Plan the order of the slides before powering the dark sections.", 11, [
    "aabCDDe", ".Fghh.S", ".Fg...j", "R..Kllj", "mn.PPQQ"
  ], "FghjKl"],

  // Split Signal
  ["Second call", "Light both numbered receivers with a single pulse.", 7, [
    "2aBccdS", "EaF..Gh", "RJJ..Gh", ".KKll.m", "..nn.PP"
  ], "aGhJ"],
  ["Two destinations", "Keep a route to both receivers as you move the rows.", 7, [
    "A..Bcc.", "Adee.f2", "GdhJJfS", "G.KKL..", "R.MML.N"
  ], "defGKLM"],
  ["Double delivery", "Connect both endpoints through the available crossing.", 8, [
    "aa.BBcc", "d...eeR", "d...fGH", "SJKKfLH", "2JMN..p"
  ], "aBcdKL"],
  ["One shared line", "Build a common route and carry the pulse to both receivers.", 9, [
    "ABcc..2", "AB..DES", "Rfg.DEh", "jjgkLLh", "MMNNPPQ"
  ], "ABcDEgh"],
  ["Crossed calls", "Align the moving rows to serve both destinations.", 10, [
    "aBBC.DS", "ef.C...", "e..GhJ.", "KlmGhJ2", "Rlm.NNP"
  ], "CefKlm"],
  ["Full duplex", "Carry the pulse to the receivers on opposite sides of the board.", 11, [
    "aBcDeef", "a.gDhJK", "2.g.lmK", "SNpqlmt", "UU.qVVR"
  ], "aBDegNpqV"],

  // Crosstalk
  ["Quiet branch", "Reach the receiver and keep the amber × terminal dark.", 7, [
    "SABCDD!", "eFFCGh.", "e.jKKLm", "N.jp.qT", "NUUpVVR"
  ], "eGhjUV"],
  ["False exit", "Look for the branch that leads to × before you send.", 7, [
    "aabccdd", "EFFggHR", "Ej..KHl", ".j.MNNP", "S.QM!.P"
  ], "cEFgHMNPQ"],
  ["Clean line", "Route the pulse around the protected terminal.", 8, [
    "AAbccde", ".FFGHHJ", "K..lMnS", "K..pQTU", "RVVpQT!"
  ], "bK"],
  ["Narrow separation", "Use the moving rows to leave a clean path to the receiver.", 9, [
    "Raa.BcD", "!E.fGGD", ".H.fjkl", ".HMNNkS", ".PQQ..."
  ], "BcDfGHlN"],
  ["Isolate the return", "Keep the near end of the protected branch disconnected.", 10, [
    "RabCC..", "!DbEFFg", ".HHjk.g", ".Lmj.nS", "PLmqqn."
  ], "bDFHjkLmn"],
  ["Signal isolation", "Shift the shared rail and route the pulse away from the protected terminal.", 10, [
    "A...bCS", "A...d.E", ".Fghd.j", ".FKhLMj", "RnPPLQ!"
  ], "AdLM"],

  // Optional Expert puzzles
  ["Live branches", "Light both receivers and keep × dark.", 9, [
    "R.Abcc.", "D.ebFF.", "DgghJJ!", "2KLhMMS", ".NNPPqq"
  ], "AbeghJ"],
  ["Shared clearance", "Light both receivers and keep × dark.", 9, [
    "a...BB2", "a...CDS", "!EFgCDH", "..FJJ.K", "RLLMM.K"
  ], "aKLM"],
  ["Quiet crossing", "Light both receivers and keep × dark.", 10, [
    "ab..CCD", "!EEFFgR", "...hjg.", "2KKhj.l", "Sm.NPPl"
  ], "bCDFglNP"],
  ["Black channel", "Light both receivers and keep × dark.", 11, [
    "AAbCCd2", "!EFGHdR", "jEkG.Lm", "j.k..nm", "S..ppnQ"
  ], "EGHnp"],
  ["Protected junction", "Light both receivers and keep × dark.", 11, [
    "S.AAbC.", ".d..b.E", "!FgH..E", "jFgkLmR", "2nnk..P"
  ], "AbCEP"],
  ["Final relay", "Light both receivers and keep × dark.", 13, [
    "R.aabcD", "2.eefc.", "GGh.f.J", "!KhLmnS", "PQQtmnU"
  ], "abcefh"],
];

// Shortest verified solutions, shown as optional targets after each first clear.
const expertTargets = [7,7,8,9,9,11];
