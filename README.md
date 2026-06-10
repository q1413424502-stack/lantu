# OpenAI 图片编辑网站

这是一个 Next.js + TypeScript 项目，使用 OpenAI 官方 SDK 调用 Images Edit API，并通过 `/api/edit-image` 返回 base64 图片。

## 安装

```bash
npm install
```

## 配置环境变量

复制示例文件：

```bash
cp .env.example .env.local
```

在 `.env.local` 中填入你的 API Key：

```bash
OPENAI_API_KEY=sk-your-api-key-here
OPENAI_BASE_URL=
OPENAI_IMAGE_EDIT_MODEL=gpt-image-2
```

如果你使用的是 OpenAI 官方 API，`OPENAI_BASE_URL` 留空即可。如果你的 Key 来自兼容 OpenAI 的中转服务，可以填它提供的 base URL。

`OPENAI_IMAGE_EDIT_MODEL` 可选，接口默认先使用 `gpt-image-2`。如果该模型不支持图片编辑或不可用，后端会自动降级尝试 `gpt-image-1`。

## 启动开发服务器

```bash
npm run dev
```

打开：

```text
http://localhost:3000
```

## 构建生产版本

```bash
npm run build
npm run start
```

## 页面功能

- 上传原图
- 原图预览
- 输入图片编辑提示词
- 默认开启“严格保留原图颜色”，适合 TEMU/SHEIN/TikTok 商品图
- 选择尺寸：保持原图尺寸、`1024x1024`、`1024x1536`、`1536x1024`、`1350x1800`
- 生成编辑后的图片
- 预览并下载结果图

选择 `1350x1800` 时，后端会先调用图片模型生成 `1024x1536`，再用服务端高质量放大输出 PNG `1350x1800`，下载文件就是 `1350x1800`。

最终输出始终会回到原图宽高。后端会先读取原图尺寸、DPI 和元数据，再根据原图比例选择最接近的图片模型尺寸生成，随后用 Sharp + Lanczos3 以 `contain` 方式缩放到原图同尺寸画布，不裁剪、不拉伸，并输出 JPG Quality 100。若原图带 DPI/EXIF，会尽量随最终 JPG 保留。

开启“严格保留原图颜色”时，后端会自动追加英文保色规则，要求模型严格保留服装颜色、图案、印花、Logo、纽扣、领口、袖口、口袋等细节；当模型为 `gpt-image-1` 时会额外传 `input_fidelity: "high"`，`gpt-image-2` 不传该参数。

## 接口

`POST /api/edit-image`

请求体为 `FormData`：

- `image`：上传的原图，支持 PNG、JPG、WebP
- `prompt`：图片编辑提示词
- `size`：`original`、`1024x1024`、`1024x1536`、`1536x1024` 或 `1350x1800`
- `preserveColor`：`true` 或 `false`，默认按 `true` 处理

响应：

```json
{
  "image": "base64-image-data",
  "mimeType": "image/png",
  "model": "gpt-image-2",
  "sourceSize": "1024x1536",
  "size": "1024x1024"
}
```

支持尺寸：

- `1024x1024`
- `1024x1536`
- `1536x1024`

## 常见错误

- 缺少 `OPENAI_API_KEY`：请检查 `.env.local`。
- API Key 无效：请确认 Key 是否正确、是否有项目权限。
- 模型无权限：请确认当前 API Key 所属项目已开通图片编辑模型权限。
- 图片格式不支持：请上传 PNG、JPG 或 WebP 图片。
- 请求失败或限流：请稍后重试，或检查服务端日志。
