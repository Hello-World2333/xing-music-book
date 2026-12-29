#!/usr/bin/env node
import fs from "fs";
// const apiBase = "https://ipv4.linyun.host:62343/proxy/linyun/xwiki";
const apiBase = "http://127.0.0.1:5178/api";
// const bookId = 23;
const bookId = 7;
const token = process.env.XWIKI_TOKEN;
if (!token) throw new Error("$XWIKI_TOKEN is gunmu");

function deepEqual(obj1, obj2) {
    if (obj1 === obj2) return true;

    if (obj1 == null || obj2 == null) return false;

    if (typeof obj1 !== "object" || typeof obj2 !== "object") return false;

    if (obj1 instanceof Date && obj2 instanceof Date) {
        return obj1.getTime() === obj2.getTime();
    }

    if (obj1 instanceof RegExp && obj2 instanceof RegExp) {
        return obj1.toString() === obj2.toString();
    }

    if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;

    const keys1 = Object.keys(obj1);
    const keys2 = Object.keys(obj2);

    if (keys1.length !== keys2.length) return false;

    for (let key of keys1) {
        if (!Object.prototype.hasOwnProperty.call(obj2, key)) return false;
        if (!deepEqual(obj1[key], obj2[key])) return false;
    }

    return true;
}

async function updateDraft() {
    console.log("正在上传草稿");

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
}

async function publishBook() {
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
}

console.log("正在读取要上传的文件");
const files = fs.readdirSync("dist").sort();
const fileDatas = files.map((f) => fs.readFileSync("dist/" + f, "utf-8"));
console.log(`文件读取完成: ${files.length} 个文件`);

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

console.log("正在拉取已发布书籍章节");

let bookChapters = [];
for (let i = 1; i <= bookDataRaw.book.chapterCount; i++) {
    console.log(`正在拉取章节: ${i}/${bookDataRaw.book.chapterCount}`);
    const res = await fetch(`${apiBase}/books/${bookId}/chapters/${i}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
    const data = await res.json();
    if (data.error) {
        throw new Error(`章节读取失败: ${res.status} ${data.error}`);
    }
    bookChapters[i - 1] = {
        title: data.chapter.title,
        body: data.chapter.body,
    };
}

const bookData = {
    title: bookDataRaw.book.title,
    language: bookDataRaw.book.language,
    config: bookDataRaw.book.config,
    tags: bookDataRaw.book.tags,
    chapters: bookChapters,
};

const draftData = {
    title: bookDataRaw.draft.title,
    language: bookDataRaw.draft.language,
    config: bookDataRaw.draft.config,
    tags: bookDataRaw.draft.tags,
    chapters: bookDataRaw.draft.chapters,
};

const newData = {
    title: bookDataRaw.draft.title,
    language: bookDataRaw.draft.language,
    config: bookDataRaw.draft.config,
    tags: bookDataRaw.draft.tags,
    chapters: fileDatas.map((data) => {
        const re =
            /\|\s*\|\s*\|\s*\|\s*\|\s*(.+?)\s*\|\s*\|\s*\|\s*\|\s*\|\s*line\(\)/;
        return {
            title: data.match(re)[1].trim(),
            body: data,
        };
    }),
};

const hasDraft =
    !bookDataRaw.book.publishedAt || Boolean(bookDataRaw.draft.updatedAt);
const isNewDataEqDraft = deepEqual(newData, draftData);
const isNewDataEqBook = deepEqual(newData, bookData);

if (isNewDataEqBook) {
    console.log("已发布书籍与本地完全一致，跳过发布");
    process.exit(0);
} else {
    console.log("已发布书籍内容不一致，正在发布新内容");
}

if (hasDraft) {
    if (isNewDataEqDraft) {
        console.log("云端草稿与本地完全一致，跳过上传");
    } else {
        throw new Error("错误: 云草稿与本地不一致，请删除草稿后重试");
    }
} else {
    await updateDraft();
}

await publishBook();
