# Record the already computed terms in the disposable observer only.
{ print }
$0 == "    const utility = benefit - cost - 5 * risk" {
  print "    if (\"measure\" in options && typeof options.measure === \"function\")"
  print "      options.measure({ kick, receiver: receiver?.id ?? null, pressure, delay, benefit, cost, risk, utility })"
  inserted++
}
END { if (inserted != 1) exit 1 }
