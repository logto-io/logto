# WeCom OAuth2 connector

The custom connector for WeCom (maybe called WXwork) social sign-in.

## Get started

Sign in to [WeCom WebUI](https://work.weixin.qq.com/) with an admin account or click **Manage the enterprise(管理企业)** from the WeCom app.

In the "App Management" tab, scroll the page down and click "Create an app".

Fill in the appropriate information according to your app. Then create.

Now we have the Agent ID (NOT APPID) and Secret.

### Website info

Set the things you need on this page. It would be like:

- Allowed users: _who can see this app_
- App Homepage: _Your app homepage. E.g., `logto.io/demo-app`_

**Important**
There are three items on this page regarding the "Developer API(开发者接口)".

1. Web Authorization and JS-SDK;
2. Log in to via authorization by WeCom;
3. Enterprise Trusted IP;

Fill them according to the guide of WeCom.

### Corp ID

If you are familiar with WeChat development, you may notice that the use of Corp ID is the same as APP ID.

You can find the Corp ID at the bottom of the "My Enterprise(我的企业)" tab page. It seems like **ww\*\*\*\*** .

## Configure the connector

So we have the Agent ID, Secret, and Corp ID.

Let's complete the form for the connector.

You can leave the `Scope` field blank as it is optional. Alternatively, you can fill in `snsapi_base` or `snsapi_privateinfo`.

**Save and done**

## Disable email sync

WeCom returns the member's email address in the `email` field, but reports no verification state for it. `email` is a directory attribute that an administrator or a contact sync can set to any address, so it is only as trustworthy as the directory it comes from.

When you create a connector in Console, **Disable email sync** starts checked. Existing connectors and drafts keep their settings.

While the switch is checked, Logto doesn't use the provider's email address as the user's primary email or to match an existing account. The address remains available in `rawData`. Users who sign up without a primary email may create a separate account and won't automatically join organizations by email domain.

Uncheck the switch to allow sync only if you trust the provider to verify email ownership.

The Management API leaves `disableEmailSync` optional. To disable sync, send `config.disableEmailSync: true` on creation and whenever you replace the config. A PATCH without `config` preserves the saved config. Supplying `config` replaces it in full, so omitting `disableEmailSync` can turn sync back on.
