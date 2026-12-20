# In disposable siblings only, supply one private memory to the native
# receiver and a separate one to its observer. Nothing else changes.
{
  if (sub(/offside = true\): Brain \{$/, "offside = true, memory?: Parameters<ReturnType<typeof makeBrain>>[0]): Brain {"))
    factories++
  if (sub(/^        }\)\(\)$/, "        })(memory)"))
    brains++
  print
}
END { if (factories != 1 || brains != 1) exit 1 }
