# PostgreSQL

`init-local.ps1` 创建本项目独立的 PostgreSQL 18 cluster、campusfix_group8 数据库、campusfix_owner 迁移账号与 campusfix_app 应用账号。重复运行不会删除数据。`stop-local.ps1` 只停止此目录的实例。

四张业务表的 DDL 在 `migrations/V1__schema.sql`，人员及楼宇在 V2。Java 的 Maven resources 将这里的迁移打包到 classpath `db/migration`，避免维护两份 SQL。Flyway 自动执行迁移。

工单示例在 `seeds/requests.json`，首次启动由服务端事务初始化。Demo reset 重置八条示例，但保留已递增的工单号码序列，避免复用已生成的编号。

连接 127.0.0.1:55432 / campusfix_group8。私有连接参数由初始化脚本生成在 `.local/connection.json`，该目录禁止进入版本控制。其目录、数据文件及日志都只属于本项目。

默认 PostgreSQL 工具路径为 `C:\Program Files\PostgreSQL\18\bin`。不修改已安装 Windows 服务，也不触碰其他数据库。查看详细权限、约束和运行步骤请读根目录 README。
