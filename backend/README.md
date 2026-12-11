# Java 21 API

Spring Boot 4.1.1，Java 21，Spring JDBC，PostgreSQL，Flyway 和 Bean Validation。控制器解析请求；WorkflowRules 校验角色/状态；RequestService 在事务里锁定版本、保存修改及历史。JsonMapper 使用 Spring Boot 4 默认的 Jackson 3。

从项目根目录运行 `./start-backend.ps1`，自动加载本机私有数据库凭据并启动 API。接口、建表、启动步骤和限制详见 `../README.md`。不要在 Java 或 properties 文件中填写明文数据库密码。

标准 Maven 命令为 `./mvnw.cmd -B package`，目标 release 21。只运行规则单元测试不需要数据库。运行 jar 时必须提供 CAMPUSFIX_DB_PASSWORD 和 CAMPUSFIX_MIGRATION_PASSWORD；建议用根目录脚本，避免在命令行暴露密码。

Tomcat 使用 NIO2 以兼容本机 Java 21 的网络通道环境。Java API 和 PostgreSQL 均仅监听 127.0.0.1。X-Demo-Actor 仅用于虚构角色演示，不代表生产身份认证。
