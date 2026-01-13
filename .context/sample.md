引用文章测试

```relationship
{
    "value": 9,
    "relationTo": "articles"
}
```

书签测试

```relationship
{
    "value": 1,
    "relationTo": "bookmarks"
}
```

引用 Case 测试

```relationship
{
    "value": 3,
    "relationTo": "cases"
}
```

代码测试

```ts
// @config: {"id":"68a58893d1f5be17f3af8476","blockName":"example","highlight":[1,6,"7-12",15],"showLineNumbers":true}
const test = "works";
console.log("123");

// 使用 useMemo 缓存列表项，只有当 headings 数组实际变化时才重新创建
const listItems = useMemo(() => {
  return headings.map((heading) => (
    <TableOfContentItem key={heading.id} heading={heading} isActive={activeId === heading.id} classNames={classNames} onScrollToHeading={scrollToHeading} />
  ));
}, [headings, activeId, classNames, scrollToHeading]);
```

stat test

```block
{
    "id": "68a588fad1f5be17f3af8477",
    "items": [
        {
            "id": "68a588fb96c9ff69f57094d3",
            "label": "开始时间",
            "value": "2022",
            "prefix": "￥",
            "suffix": "+",
            "startValue": "2019",
            "tabularNums": false
        },
        {
            "id": "68a5b732062c8e9e3a9000e4",
            "label": "结束时间 ",
            "value": "30329",
            "suffix": "k",
            "startValue": "213",
            "tabularNums": true
        },
        {
            "id": "68b1220564e32dba1751ba04",
            "label": "测试内容",
            "value": "202020",
            "startValue": "0"
        },
        {
            "id": "68b1222264e32dba1751ba06",
            "label": "服务客户",
            "value": "30323",
            "startValue": "0"
        },
        {
            "id": "68b1458cdf13e86995516ca2",
            "label": "最新内容",
            "value": "10",
            "startValue": "0"
        }
    ],
    "columns": "2",
    "blockName": "some numbers",
    "blockType": "inlineStats",
    "large_label": false
}
```

清单测试

- [x] 苹果
- [ ] 梨子
- [ ] 空调

[文章]{"type":"internal-link","newTab":false,"label":"「服务」页面设计指南： \n 清晰传达服务优势，建立信任，促成客户转化","value":4,"relationTo":"articles"}链接测试，外链[测试]{"type":"custom-link","url":"https://www.baidu.com","newTab":false}

```block
{
    "id": "68b1489221ebc953a5464c66",
    "items": [
        {
            "id": "68b148973604f1ef8d5d591f",
            "collapsed": false,
            "cardHeader": {}
        }
    ],
    "fontSize": "base",
    "blockName": "",
    "blockType": "inlineAccordion",
    "selectionMode": "single",
    "showCollapseAll": true,
    "defaultCollapsed": true,
    "selectionBehavior": "toggle"
}
```

```block
{
    "id": "68b148d321ebc953a5464c67",
    "items": [],
    "fontSize": "base",
    "blockName": "",
    "blockType": "inlineAccordion",
    "selectionMode": "single",
    "showCollapseAll": true,
    "defaultCollapsed": true,
    "selectionBehavior": "toggle"
}
```

| 食物 | 等级 |
| ---- | ---- |
| 苹果 | 好吃 |

内部[链接]{"type":"internal-link","newTab":true,"label":"如何用域名提升品牌影响力？ 从选择到注册的全流程解析","value":5,"relationTo":"articles"}测试。
