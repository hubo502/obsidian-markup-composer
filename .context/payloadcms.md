## HTTP 请求授权

```ts
const response = await fetch("http://localhost:3000/api/{collection}", {
  headers: {
    Authorization: `users API-Key ${YOUR_API_KEY}`,
  },
});
```

## /api/reflection 正常返回的数据参考

```json
{
  "collections": [
    {
      "slug": "users",
      "labels": {
        "singular": "用户",
        "plural": "用户"
      }
    },
    {
      "slug": "media",
      "labels": {
        "singular": "资源",
        "plural": "资源"
      }
    },
    {
      "slug": "pages",
      "labels": {
        "singular": "页面",
        "plural": "页面"
      }
    },
    {
      "slug": "articles",
      "labels": {
        "singular": "文章",
        "plural": "文章"
      }
    },
    {
      "slug": "cases",
      "labels": {
        "singular": "案例",
        "plural": "案例"
      }
    },
    {
      "slug": "bookmarks",
      "labels": {
        "singular": "书签",
        "plural": "书签"
      }
    },
    {
      "slug": "categories",
      "labels": {
        "singular": "分类",
        "plural": "分类"
      }
    },
    {
      "slug": "reusables",
      "labels": {
        "singular": "复用模块",
        "plural": "复用模块"
      }
    },
    {
      "slug": "people",
      "labels": {
        "singular": "人员",
        "plural": "人员"
      }
    },
    {
      "slug": "search",
      "labels": {
        "singular": "搜索结果",
        "plural": "搜索结果"
      }
    },
    {
      "slug": "forms",
      "labels": {
        "singular": "表单",
        "plural": "表单"
      }
    },
    {
      "slug": "form-submissions",
      "labels": {
        "singular": "表单提交",
        "plural": "表单提交"
      }
    },
    {
      "slug": "redirects",
      "labels": {
        "singular": "Redirect",
        "plural": "Redirects"
      }
    },
    {
      "slug": "sm-notes",
      "labels": {
        "singular": "笔记",
        "plural": "笔记"
      }
    },
    {
      "slug": "payload-kv",
      "labels": {
        "singular": "Payload Kv",
        "plural": "Payload Kvs"
      }
    },
    {
      "slug": "payload-jobs",
      "labels": {
        "singular": "Payload Job",
        "plural": "Payload Jobs"
      }
    },
    {
      "slug": "payload-folders",
      "labels": {
        "singular": "Folder",
        "plural": "Folders"
      }
    },
    {
      "slug": "payload-locked-documents",
      "labels": {
        "singular": "Payload Locked Document",
        "plural": "Payload Locked Documents"
      }
    },
    {
      "slug": "payload-preferences",
      "labels": {
        "singular": "Payload Preference",
        "plural": "Payload Preferences"
      }
    },
    {
      "slug": "payload-migrations",
      "labels": {
        "singular": "Payload Migration",
        "plural": "Payload Migrations"
      }
    }
  ],
  "globals": [
    {
      "slug": "website",
      "label": "网站设置"
    },
    {
      "slug": "header",
      "label": "Header"
    },
    {
      "slug": "footer",
      "label": "页脚"
    },
    {
      "slug": "sm-settings",
      "label": "Sm Settings"
    }
  ]
}
```
