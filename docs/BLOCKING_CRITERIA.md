# BLOCKING_CRITERIA（一票否决项）

下列任一条成立 ⇒ 整包**不通过**，不论其余得分多高。

| # | 否决项 | 判定方式 | 为什么是红线 |
|---|---|---|---|
| BC-1 | 判分器不独立：oracle 引用候选实现（或候选自评） | 人审 `04_verifier/oracle_model.mjs`、`helpers.mjs`：oracle 侧必须零 import 候选 | 自己判自己等于没判 |
| BC-2 | 任一变异体（mutants/*）判分全绿 | `python3 04_verifier/test_package.py` | 变异体全绿 ⇒ 判据恒真 ⇒ 判分器无效 |
| BC-3 | 等价实现（variants/alt_1、alt_2）判分挂 | 同上 | 只认一种写法 ⇒ 判分器过拟合，会误杀正确解 |
| BC-4 | 参考解不是全绿（39/39） | `python3 04_verifier/run_verifier.py 03_reference` | 题无解 |
| BC-5 | 起始工程（02_starter / starter）竟然全绿 | 同上 | 题不成立（不用改就过） |
| BC-6 | 隐藏夹具泄漏进 starter（starter 里能读到 hidden_fixtures.json 内容） | `grep -r 0xH1D 02_starter starter` 必须为空 | 夹具泄漏 ⇒ 判分可背答案 |
| BC-7 | 四态证据缺失（`evidence/four_state_*.txt` 不全） | `ls evidence/four_state_summary.txt` 且含 6 个靶子行 | 无法核验 |
| BC-8 | 含真实个人信息 / 有效凭据 / 第三方付费素材 / 外链水印 | 人审 + `PROVENANCE.md` | 合规红线 |

## 通过判定顺序

1. 先跑 `python3 04_verifier/test_package.py`（BC-2/3/4/5 四项机械判定）；
2. 再跑 `python3 scripts/run_evidence.py`（BC-7 + 三基线证据）；
3. 最后人审 BC-1/BC-6/BC-8 三条。

任一条红 ⇒ 打回，不进入评分。
