### Jest reporter

[![npm](https://img.shields.io/npm/v/jest-html-reporters.svg)](https://www.npmjs.com/package/jest-html-reporters)
[![NPM downloads](http://img.shields.io/npm/dm/jest-html-reporters.svg)](http://npmjs.com/jest-html-reporters)
[![license](https://img.shields.io/npm/l/jest-html-reporters.svg)](https://www.npmjs.com/package/jest-html-reporters)

[English](../readme.md) | 简体中文

这个一个Jest reporter插件，用Jest的测试结果来生成静态静态HTML报告页面。

[4.0.0 在线示例](https://hazyzh.github.io/report.html)

以下截图来自真实 Jest 演示运行，包含一条用于展示错误详情的故意失败用例。

![4.0.0 report overview](../readmeStatic/report-overview.png)

<details>
<summary>深色主题预览</summary>

![4.0.0 dark theme](../readmeStatic/report-dark.png)

</details>

### 安装

---

```shell
  # yarn
  yarn add jest-html-reporters --dev
  # npm
  npm install jest-html-reporters --save-dev
```

### 使用

---

可以通过以下Jest配置,使用当前插件去生成测试结果页 (`jest.config.json`):

```json
"jest": {
  ...,
  "reporters": [
    "default",
    "jest-html-reporters"
  ],
  ...
}

```
当你在终端跑完Jest测试后，会在根目录下生成一个名字叫做`jest_html_reporters.html`的文件，打开这个页面就可以看到对应的结果信息。

### 可选配置项

下列参数是当前reporter的可选配置项.

| 参数名称|  类型         | 默认值 | 描述  |环境变量名称 |
| :------------------------- | :--------- | :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| `publicPath`               |  string  | '' | 生成文件的根目录 | JEST_HTML_REPORTERS_PUBLIC_PATH  |
| `filename`                 |  string  | jest_html_reporters.html | 生产文件的文件名 <br> 例如`report.html` | JEST_HTML_REPORTERS_FILE_NAME  | 
| `includeConsoleLog`       | boolean   | false | 设置为`true`可以把console logs 信息包含在测试结果中 **注意:** 前提条件是在运行jest 测试时候确保 `--verbose=false` 使得可在测试过程中拿到console log信息.|JEST_HTML_REPORTERS_INCLUDE_CONSOLE_LOG  |
| `darkTheme`               | boolean   | false    | 可以配置是否默认使用黑暗模式|JEST_HTML_REPORTERS_DARK_THEME |
| `failureMessageOnly`       |  number  | 0 | **0** : 总是创建报告文件。  <br>**1** : 在报告页面里只展示错误的测试。  <br>**2** : 仅在测试失败或过期快照导致整次运行失败时创建报告。| JEST_HTML_REPORTERS_FAILURE_MESSAGE_ONLY |
| `inlineSource`             | boolean | false |  生成所有内容到一个单独的html文件中 [#184](https://github.com/Hazyzh/jest-html-reporters/issues/184) | JEST_HTML_REPORTERS_INLINE_SOURCE |
| `pageTitle`                |  string  | Report | 指定页面标题以及header栏里展示的标题 |JEST_HTML_REPORTERS_PAGE_TITLE |
| `logoImgPath`              |  string  | undefined| logo图片的相对路径，会在页面左上角展示。|JEST_HTML_REPORTERS_LOGO_IMG_PATH |
| `hideIcon`                 |  boolean | false | 隐藏左上角的GitHub 图标 | JEST_HTML_REPORTERS_HIDE_ICON |
| `expand`                   |  boolean | false | 标记是否展开所有测试文件，默认关闭 |JEST_HTML_REPORTERS_EXPAND|
| `testCommand`              |  string  | "" | 页面内可复制测试路径，这里可以给复制的信息前面加一些自定义参数。| JEST_HTML_REPORTERS_TEST_COMMAND | 
| `openReport`               |  json    | in dev=true, rest=false |  是否自动打开测试结果页面 |JEST_HTML_REPORTERS_OPEN_REPORT |
| `urlForTestFiles`          | string  | ''          |  测试文件的 url。 如果用户设置此值，详细信息表会显示指向每一行的图标链接。 该链接是通过为每个测试加入 urlForTestFiles 和 relativePath（如 `/src/utils/index.test.js`）来构建的。 参考 [#221](https://github.com/Hazyzh/jest-html-reporters/issues/221)|JEST_HTML_REPORTERS_URL_FOR_TEST_FILES  |
| `customInfos`              |  array   | undefined | 展示一些自定义的信息,例如 `[ {title: 'test1', value: 'test1'}, {title: 'test2', value: 'test2'}]`, you can also set value to a environment variable **JEST_HTML_REPORTERS_CUSTOM_INFOS**, 可用参考 [#32](https://github.com/Hazyzh/jest-html-reporters/issues/32) |JEST_HTML_REPORTERS_CUSTOM_INFOS |
| `enableMergeData`          | boolean  | false | 是否合并测试文件内数据 | JEST_HTML_REPORTERS_ENABLE_MERGE_DATA |
| `dataMergeLevel`           | number   | 2  |  合并数据的级别 |JEST_HTML_REPORTERS_DATA_MERGE_LEVEL  |
| 此配置只支持环境变量参数       |  string  | system default temporary directory | 临时文件存放路径 |JEST_HTML_REPORTERS_TEMP_DIR_PATH |
---

#### 添加report配置的例子

```json
...,
"reporters": [
  "default",
  ["jest-html-reporters", {
    "publicPath": "./html-report",
    "filename": "report.html",
    "openReport": true
  }]
]
```

---

### some features.

- 折叠测试组

当一个文件超过 8 条用例时，展开后的首行会显示 Merge Data / Merge Level。勾选后按 describe 层级分组，默认层级为 2；也可以直接搜索、筛选和展开树形表格。[#37](https://github.com/Hazyzh/jest-html-reporters/issues/37).

例如
![merge data example](../readmeStatic/report-grouping.png)

- 添加一些文件（例如截图）在测试报告中

这个功能是关于[#36](https://github.com/Hazyzh/jest-html-reporters/issues/36), 这里提供一个`addAttach`的方法.

```
interface IAddAttachParams {
    attach: string | Buffer;
    description: string;
    context: any;
    bufferFormat: string;
}
```

该方法一共有三个参数，`description`简单易懂。 参数 **`attach`** 指的是图像，你可以传递一个 `buffer` 或 `string`，如果它是buffer，该包将帮助您创建一个名为 `jest-html-reporters-attach` 的目录并且 在 `publicPath` 下将该 `buffer` 保存为 `jpg` 图像。 如果您已经保存了图像，只需将图像的路径作为 attach 参数传递即可。
`context` 是可选参数。 这里可以指定**context**（默认是this.global）。

这个是使用 [puppeteer](https://github.com/puppeteer/puppeteer) 的一个例子.

```javascript
// Example attach with **buffer**
const { addAttach } = require("jest-html-reporters/helper");
const puppeteer = require("puppeteer");

describe("just examples", () => {
  test("test buffer", async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto("https://www.google.com");
    const data = await page.screenshot();
    await browser.close();
    await addAttach({
      attach: data,
      description: 'img 1',
    });
    await addAttach({
      attach: await fs.readFileSync('./test.mp4'),
      description: 'img 1',
      bufferFormat: 'mp4',
    });
    expect(1).toBe(1);
  });
});
```

```javascript
// Example attach with **string**
const { addAttach } = require("jest-html-reporters/helper");
const puppeteer = require("puppeteer");
const path = require("path");

describe("just examples", () => {
  test("case string", async () => {
    const filePath = path.resolve(__dirname, "./test.jpg");
    await browser.close();
    await addAttach({
      attach: filePath,
      description: 'test google 2',
    });

    await addAttach({
      attach: 'www.example.com/test.mp4',
      description: 'test video 2',
    });
    expect(1).toBe(2);
  });
});
```

测试结果将会
![example](../readmeStatic/report-attachment.png)

- 添加日志信息

此功能关于 [#63](https://github.com/Hazyzh/jest-html-reporters/issues/63) 和 [#64](https://github.com/Hazyzh/jest-html-reporters/issues/63)。 它允许您使用 addMsg() 向 html 报告添加消息或记录内容

```
/**
 * @param {object} options - options object
 * @param {string | object} options.message - message string
 * @param {any} [options.context] - custom context (optional)
 */
const addMsg = async ({ message, context }) => { ... }
```

只需要一个参数。 可以传入字符串或者可以序列化的对象，对于可序列化的对象会默认用`JSON.stringify(object, null, 2)`保存，该对象在报告页面页将被美化。
`context` 是可选参数。 这里可以指定**context**（默认是this.global）。

这是一个使用 [Nightmare](https://www.npmjs.com/package/nightmare) 的例子.

```javascript
const { addAttach, addMsg } = require("jest-html-reporters/helper");
const Nightmare = require("nightmare");

describe("Yet another example", () => {
  test("Both addAttach & addMsg with failure", async () => {
    const nightmare = Nightmare({ show: true });
    await addMsg({ message: JSON.stringify({ won: 1, too: 2 }, null, 2) });
    await nightmare.goto("https://duckduckgo.com");
    const s1 = await nightmare.screenshot();
    await addAttach(s1, "test duckduckgo 1");
    await nightmare.end();
    await addMsg({ message: JSON.stringify(process, null, 2) });
    expect(2).toEqual(1);
  }, 20000);
  test("addMsg with success", async () => {
    await addMsg({ message: JSON.stringify({ free: 3, for: 4 }, null, 2) });
    expect(2).toEqual(2);
  });
});
```

![example](../readmeStatic/report-message.png)

![example](../readmeStatic/report-message-success.png)

- 展示文件连接在测试结果中

如果用户为 urlForTestFiles 设置了一些值，详细信息表会显示指向每一行的图标链接。 该链接是通过连接 urlForTestFiles（例如：`https://github.com/Hazyzh/jest-html-reporters/blob/master`）和 relativePath（例如：`/src/utils/index.test.js`）构建的 对于每个测试。

![Details Table shows an icon link to each rows.](../readmeStatic/report-source-links.png)


### 4.0 报告页面

展示页面已替换为 TypeScript、Tabulator 和内联 SVG，不再使用 React、Ant Design
或 Recharts。原有 reporter 配置以及 `jest-html-reporters/helper` 中的 `addAttach`、
`addMsg` 调用方式保持兼容。

设置 `inlineSource: true` 时，脚本、样式和可读取的本地附件会内嵌到单个 HTML。
默认的 `inlineSource: false` 仍输出 HTML 和配套资源目录。远程附件保留为可点击链接，
打开报告时不会自动下载；覆盖率和源码链接仍指向原位置。

表格采用统一的文件／分组／用例树形布局，支持搜索、排序、状态筛选、虚拟滚动以及
单文件分组。单个文件超过 8 条用例时，展开后的首行显示 Merge Data / Merge Level。
默认合并层级为 2，默认不启用合并。耗时图使用 SVG，区间选择是一条带两个端点的滑块。
`customInfos` 与 3.x 一致，字符串按作者提供的 HTML 展示，保留标签、样式和属性，不做白名单过滤。
测试错误、日志文本和内嵌报告 JSON 的转义独立保留。

Status 的 Files 范围按文件筛选，展开后保留该文件内所有用例；Tests 范围仅保留匹配状态的用例。
Show execution time 关闭时显示文件结束时间减开始时间，开启时显示该文件各用例 `duration` 的总和。
页面保留当前绿色主色、卡片和树形表格，桌面内容最大宽度为 1800px。

4.0 会校验布尔、数字和 JSON 配置；无效配置可能直接报错。完整变更见[版本记录](../changeLog.md)。

开发、测试和兼容性说明见[报告页面架构](./architecture/report-viewer.md)。

### 过期快照

当保存的快照不再被测试使用，导致 Jest 运行失败时，页面顶部会显示失败提示，
对应文件下增加 **Obsolete snapshots** 记录。点击 **Info** 或 **View snapshot issues**
可查看未使用的快照名称；没有对应测试文件的快照文件会列在顶部提示的详情中。

快照维护错误不计作用例失败，通过率和用例计数保持 Jest 的真实结果，因此可能出现
“用例通过率 100%，但运行失败”。Failed 和 Not passed 筛选包含过期快照记录，
Execution errors 仍仅表示测试执行错误。`failureMessageOnly: 1/2` 均保留这类错误，
即使没有失败用例也会生成报告。成功更新快照后不再提示错误，资源模式和
`inlineSource: true` 单 HTML 模式均支持。
