# README_缺陷集更正（为什么只有 F1 + F2 两个缺陷）

> 这份文件是给复核人看的更正记录：本包早先的草稿里写过第三个缺陷 F3（动画窗），
> 实测后确认「不成立」，按实情撤掉。撤掉的理由写在下面，可复算。

## 一、最终口径（现行）

| 缺陷 | 位置 | 现象 | 守它的用例 |
|---|---|---|---|
| **F1** ASCII 丢目标 | `02_starter/src/lib/generator.js` 的 `levelToAscii` | 玩家站目标点时导出成 `@`（目标点被吃掉）、箱子落位导出成 `$` 而非 `*` ⇒ 归档文本不是无损可逆的表 | `test_01` 第 3、4 条 |
| **F2** 帧状态共享可变引用 | `02_starter/src/lib/playback.js` | 帧里塞的是同一个可变 `state`，状态就地改写 ⇒ 早先视图被最后状态倒灌，所有帧「看到的都是末态/已通关」 | `test_03` 第 1、2 条 |

`02_starter` 实测 **10 passed / 4 failed**（挂的就是上面 4 条），与两条缺陷一一对应。

## 二、「F3 动画窗」为什么不成立

`test_04` 第 2 条（8 帧动画窗）在 **`02_starter` 起始工程里就满足**：`playback.js` 的 `animState`
起始版已经按 12 帧动作槽 / 8 帧动画窗出 `phase`、`anim` 字段。

- 判定：起始工程就能过的断言 ⇒ 它考的是「别改坏」的契约，不是待修的缺陷；
- 处置：RUBRIC 里把该项从「F3 判据点」改成「契约项」，**不设**对应变异体
  （变异体必须是「修好了才过、没修就挂」的单点回退）。

## 三、被放弃的 F1'「贪心最佳优先求解器」

早先试过把「求解器换成贪心最佳优先」当第三个缺陷：

- 做法：24 个随机样本上比对贪心与最优 BFS 的最短步数；
- 结果：**24 个样本全部同值（0/24 差异）** ⇒ 判据抓不住 ⇒ 放弃；
- 改用「ASCII 丢目标」作 F1（隐藏夹具 `SYN-2`/`SYN-3` 专门锁 `+` 与 `*` 两个三态字符）。

## 四、可复算

```bash
python3 04_verifier/run_verifier.py 02_starter    # 10 passed / 4 failed（test_01 3/4、test_03 1/2）
python3 04_verifier/run_verifier.py 03_reference  # 14 passed / 0 failed
python3 04_verifier/test_package.py               # 四态断言：reference 绿 / starter 挂 / mutants 挂 / alts 绿
```

同一口径也记在 `docs/VERIFIER_REVIEW.md` 与 `docs/SPEC.md` 第 6 条。
