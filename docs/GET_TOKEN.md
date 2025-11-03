# 如何获取 Authorization Token

如果你想使用本地图片自动上传功能,需要获取 `authorization` token。

## 步骤

### 1. 打开浏览器开发者工具

1. 访问 https://grsai.com
2. 按 `F12` 打开开发者工具
3. 切换到 `Network` (网络) 标签

### 2. 上传一张图片

1. 在网站上找到图片上传功能
2. 上传任意一张图片

### 3. 查找上传请求

1. 在 Network 标签中搜索 `uploadFile`
2. 找到 `https://api.grsai.com/client/resource/uploadFile` 请求
3. 点击该请求

### 4. 复制 Authorization

1. 在右侧面板找到 `Request Headers` (请求头)
2. 找到 `authorization` 字段
3. 复制完整的 token 值 (类似于: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`)

### 5. 添加到配置文件

将 token 添加到 `config.json`:

```json
{
  "apiKey": "your-api-key",
  "authorization": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "uploadHost": "https://api.grsai.com",
  ...
}
```

## 示例截图说明

```
Network 标签
├── uploadFile
    ├── Headers
    │   ├── Request Headers
    │   │   ├── authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...  ← 复制这个
    │   │   ├── content-type: multipart/form-data
    │   │   └── ...
```

## 注意事项

- Token 有有效期,过期后需要重新获取
- Token 是登录凭证,不要分享给他人
- 如果不需要上传本地图片,可以不配置 authorization

## 使用本地图片示例

配置好 authorization 后,就可以使用本地图片了:

```json
{
  "authorization": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "videos": [
    {
      "prompt": "基于这张图片生成视频",
      "localImagePath": "D:/images/my_reference.jpg",
      "count": 5
    }
  ]
}
```

工具会自动上传图片并使用返回的 URL 生成视频。
