#!/usr/bin/env node
import fs from "fs";
const apiBase = "https://ipv4.linyun.host:62343/proxy/linyun/xwiki";
// const apiBase = "http://127.0.0.1:5178/api";
const bookId = 23;
const token = process.env.XWIKI_TOKEN;
if (!token) throw new Error("$XWIKI_TOKEN is gunmu");

console.log("正在读取要上传的文件");
const files = fs.readdirSync("dist").sort();
console.log(files);
const fileDatas = files.map((f) => fs.readFileSync("dist/" + f, "utf-8"));
console.log("文件读取完成");

console.log("正在读取草稿");
const bookRes = await fetch(`${apiBase}/books/${bookId}/draft`, {
    method: "GET",
    headers: {
        Authorization: `Bearer ${token}`,
    },
});
const bookDataRaw = await bookRes.json();
if (bookDataRaw.error) {
    throw new Error(`草稿读取失败: ${bookRes.status} ${bookDataRaw.error}`);
}
console.log("草稿读取完成");

const bookData = {
    draft: bookDataRaw.draft ?? bookDataRaw.book,
};

console.log("正在上传草稿");
const newData = {
    title: bookData.draft.title,
    language: bookData.draft.language,
    config: bookData.draft.config,
    tags: bookData.draft.tags,
    chapters: fileDatas.map((data) => {
        const re =
            /\|\s*\|\s*\|\s*\|\s*\|\s*(.+?)\s*\|\s*\|\s*\|\s*\|\s*\|\s*line\(\)/;
        return {
            title: data.match(re)[1].trim(),
            body: data,
        };
    }),
};
const pubRes = await fetch(`${apiBase}/books/${bookId}/draft`, {
    method: "PUT",
    headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
    },
    body: JSON.stringify(newData),
});
const pubData = await pubRes.json();
if (pubData.error) {
    throw new Error(`上传草稿失败: ${pubRes.status} ${pubData.error}`);
}
console.log("上传草稿完成");

console.log("正在发布书籍");
const publishRes = await fetch(`${apiBase}/books/${bookId}/publish`, {
    method: "POST",
    headers: {
        Authorization: `Bearer ${token}`,
    },
});
const publishData = await publishRes.json();
if (publishData.error) {
    throw new Error(`发布书籍: ${publishRes.status} ${publishData.error}`);
}
console.log("发布书籍完成");
