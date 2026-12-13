# OC 核心与扩展架构

## 模块边界

- `src/modules/characters/domain`：角色字段、修订及酒馆投影的纯函数。
- `src/modules/characters/application`：工作台能力接口，禁止依赖 UI、Store 和存储。
- `src/modules/characters/ui`：独立角色编辑器，通过能力接口保存、生成候选和创建卡片。
- `src/app/CharacterWorkspaceContainer.tsx`：组装数据库、保存服务和桌面 AI 能力。
- `src/infrastructure/persistence`：按条目、标签、素材、关系、地图、时间线、模板拆分仓储；数据库结构与项目文件保存独立。
- `src/lib/storage/database.ts`：数据库生命周期、跨仓储事务、导入导出与现有调用兼容的立面。
- `src/store/slices`：项目、条目、关系、素材等状态切片；`store/index.ts` 仅组装。

ESLint 限制角色领域、应用层和 UI 的反向依赖。已有小说、TRPG 工作流通过数据库立面继续工作，无需同时重写全部扩展。

## 数据归属与保存

人物沿用 Entry ID。结构化档案以 ID 存于项目 Studio 文档，历史修订与档案一起提交。世界条目的名称、摘要与档案联动；已接管的外貌、性格、动机内置字段读取档案，不保留第二份可编辑值。自由正文、素材、关系仍由世界仓储负责。

角色提交检查预期修订，使用无异步等待的 SQL 事务。世界编辑入口更新同一档案修订。Studio 草稿保存不能覆盖正式角色或既有会话快照。磁盘写入仍走现有串行保存队列；`saveProject()` 返回本次操作结果，不能用另一次操作的全局状态判断成功。

工作台保存失败保留输入和已提交角色 ID，重试不会新建第二个角色；页面切换等待草稿刷新。旧存档兼容不属于本轮验收范围，但本版本完整导出、导入和重启恢复需要通过测试。

## 酒馆与 AI

角色卡保存来源 ID、修订和原始投影。同步比较原始值、当前卡片和新档案，冲突默认保留卡片；开场白及专属提示词不参与投影。收藏更新是独立操作。角色删除后，现有卡片仍保留内容，但来源不可再同步。

会话首次建立时冻结角色卡内容，后续档案和卡片编辑不回写快照。AI 角色生成先进入候选预览，经作者采纳成为草稿，再经保存成为正式档案；候选不能覆盖后来修改的草稿。

## 验证入口

- `npm run test`：修订冲突、并发、保存失败恢复、跨项目保存结果、世界编辑联动、过期草稿、会话快照及备份往返。
- `npm run test:characters`：OC、AI 候选、酒馆冲突同步、切换刷新与加密重启。
- `npm run test:studio`、`test:world`、`test:lan`、`test:automation`：已有扩展回归。
- `npm run lint`、`format:check`、`build`：静态边界、格式与生产构建。

桌面脚本支持 `WDWORLD_TEST_ELECTRON` 指定测试运行时；每次使用独立临时数据目录和本地模拟模型，不使用实际项目与付费模型。

## 页面与布局边界

`App.tsx` 编排左侧导航，`CreationOverview` 只读取真实项目内容。角色工作台通过 port 获取封面、初始选择和档案，不直接依赖数据库。画廊与阅读视图共用角色身份。

`notebook.css` 定义应用纸色、强调色和公共导航；`workbench-layouts.css` 使用各页面语义类定义布局。小说步骤横排，窄窗口改为顺序滚动；图谱、时间线和地图保留原有操作状态。`WorkshopNavigation` 切换已挂载分区的可见性，不卸载表单或接管保存。房间的呈现顺序由界面控制，公开资料权限与 AI 生命周期仍由原有服务负责。

## 启动和产物

`start-desktop.cmd` 将模式传给 `scripts/start-desktop.ps1`。默认检查 Node.js 和依赖，必要时按锁文件安装，然后调用 `npm run desktop`；`--package` 按 package.json 版本查找桌面包；`--check` 不安装、不启动。运行路径不引用测试产物。

`npm run test:layout` 使用独立示例项目验证 9 个工作台、项目首页、开房、分区导航和 1440/1000 像素窗口。测试输出写入 `test-results/`，隔离配置写入系统临时目录。删除这些产物不等于删除测试源码或用户项目。

角色画廊、档案阅读和编辑使用独立界面状态；`CharacterDossier` 只展示档案投影，不访问 Store 或数据库。`character-pages.css` 管理画廊、三栏档案及小说章节目录布局。`src/assets/ui/` 中的水彩素材仅用于装饰和缺省头像，不写入或替换项目素材。
