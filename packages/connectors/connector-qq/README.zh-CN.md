# QQ社交连接器

QQ社交登录 Logto 官方连接器 [English Documentation](https://github.com/logto-io/logto/tree/master/packages/connectors/connector-qq/README.md)

**目录**

- [QQ社交连接器](#qq社交连接器)
  - [开始上手](#开始上手)
  - [配置QQ Connect应用](#配置qq-connect应用)
  - [选择身份标识](#选择身份标识)
  - [查询 QQ 用户](#查询-qq-用户)
  - [测试QQ连接器](#测试qq连接器)
  - [参考](#参考)

QQ是腾讯旗下的社交平台，拥有超过6亿用户。本连接器可以帮助终端用户使用QQ账号登录你的应用。

## 开始上手

1. 在[QQ互联平台](https://connect.qq.com/)创建开发者账号
2. 访问[应用管理](https://connect.qq.com/manage.html)
3. 创建一个新应用（如果还没有）

## 配置QQ Connect应用

1. 访问[应用管理](https://connect.qq.com/manage.html)
2. 配置应用设置:
   - 打开要用于登录的应用，点击「应用信息」
   - 添加「网站地址」: `logto_endpoint`
   - 添加「网站回调域」: `${logto_endpoint}/callback/${connector_id}`
3. 从应用信息页获取 `APP ID` 和 `APP Key`
4. 将第 3 步获取的值填入 Logto 管理控制台的 `clientId` 和 `clientSecret` 字段

## 选择身份标识

默认的 `get_user_info` 权限用于获取用户的昵称和头像。如果控制台显示 **User identifier** 选项，请在保存连接器前选择 Logto 用于识别用户的标识。

- **OpenID** 是控制台新建连接器时的默认选项，用于在单个 QQ 应用内识别用户。Logto 只请求和保存 `openid` 和 `client_id` 两个标识，无需申请 UnionID 权限。
- **UnionID** 用于在已打通的多个 QQ 应用之间识别用户。请先申请 [UnionID 权限](https://wiki.connect.qq.com/unionid介绍/)。Logto 会保存 `unionid`、`openid` 和 `client_id`。如果 QQ 未返回 UnionID，登录将失败。

未设置身份标识类型的已有连接器继续使用 UnionID。控制台未提供该选项时，或通过 Management API 创建连接器时省略了 `config.identityIdType`，也会使用 UnionID。支持选择时，可显式指定 `openid` 或 `unionid`。创建后无法修改身份标识类型，替换配置时省略该字段会保留原有选择。

重新配置或重建连接器时，请沿用原来的 QQ App ID 和身份标识类型。更改这些设置可能导致已有用户无法登录原账号或产生重复账号。

## 查询 QQ 用户

新绑定 QQ 身份时，Logto 会将标识保存到 `identities.qq.details.rawData`。已绑定的用户再次登录时，不会自动补齐缺失的标识。

使用 `GET /api/users?identityType=social&identityProvider=qq&identityId=<id>` 查询。OpenID 模式下，传入当前 QQ 应用的 OpenID。UnionID 模式下，传入 UnionID。即使 `rawData` 中保存了两种标识，该接口也只匹配 `identities.qq.userId`。

## 测试QQ连接器

大功告成！别忘了在[登录体验](https://{logto_endpoint}/console/connectors/social)中启用该连接器。

## 参考

- [QQ Connect 接入指南](https://wiki.connect.qq.com/%E5%87%86%E5%A4%87%E5%B7%A5%E4%BD%9C_oauth2-0)
- [QQ开放平台API文档](https://wiki.connect.qq.com/)
