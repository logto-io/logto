# QQ social connector

The official Logto connector for QQ social sign-in [中文文档](https://github.com/logto-io/logto/tree/master/packages/connectors/connector-qq/README.zh-CN.md)

**Table of Contents**

- [QQ social connector](#qq-social-connector)
- [Get started](#get-started)
- [Configure QQ Connect application](#configure-qq-connect-application)
- [Choose a user identifier](#choose-a-user-identifier)
- [Find a QQ user](#find-a-qq-user)
- [Test QQ connector](#test-qq-connector)
- [References](#references)

QQ is a social platform by Tencent with over 600 million users. This connector helps end-users sign in to your application using their QQ accounts.

## Get started

1. Create a developer account on [QQ Connect platform](https://connect.qq.com/)
2. Access the [Application Management](https://connect.qq.com/manage.html)
3. Create a new application (if you don't already have one)

## Configure QQ Connect application

1. Access the [Application Management](https://connect.qq.com/manage.html)
2. Configure the OAuth settings:
   - Open the application you want to use for sign-in, and click on "Application Info"
   - Add "Website Callback Domain": `logto_endpoint`
   - Add "Website Callback URL" : `${logto_endpoint}/callback/${connector_id}`
3. Get the `APP ID` and `APP Key` from the application info page
4. Fill in the values from step 3 to the `clientId` and `clientSecret` fields in the Logto Admin Console

## Choose a user identifier

The default scope is `get_user_info` for the user's nickname and avatar. Choose how Logto identifies users in the **User identifier** field.

- **UnionID** is the default in Console and the Management API. It identifies the user across linked QQ applications. Apply for [UnionID permission](https://wiki.connect.qq.com/unionid介绍/) first. Logto saves `unionid`, `openid`, and `client_id`. Sign-in fails if QQ does not return a UnionID.
- **OpenID** identifies the user within one QQ application. Select it if your app does not have UnionID permission. Logto saves `openid` and `client_id` without requesting UnionID.

Existing connectors with a blank **User identifier** field continue to use UnionID.

**Warning** — Changing the identifier type or QQ App ID does not migrate existing identities. Users may lose access to their accounts or create duplicate accounts. Keep both values unchanged when recreating a connector.

In the Management API, set `config.identityIdType` to `openid` or `unionid`. Omitting this field when creating a connector or replacing its `config` selects UnionID. To keep OpenID, include `identityIdType` in every replacement. A PATCH without `config` preserves the current setting.

## Find a QQ user

Logto saves the identifiers in `identities.qq.details.rawData` when a user links a new QQ identity. Signing in again does not add missing identifiers to an existing identity.

Use `GET /api/users?identityType=social&identityProvider=qq&identityId=<id>` with the selected ID. In OpenID mode, pass the OpenID for the configured QQ application. In UnionID mode, pass the UnionID. This lookup only matches `identities.qq.userId`, even when `rawData` contains both identifiers.

## Test QQ connector

That's it! Don't forget to enable the connector in the [Sign-in Experience](https://{logto_endpoint}/console/connectors/social).

## References

- [QQ Connect Integration Guide](https://wiki.connect.qq.com/%E5%87%86%E5%A4%87%E5%B7%A5%E4%BD%9C_oauth2-0)
- [QQ Open Platform API Documentation](https://wiki.connect.qq.com/)
