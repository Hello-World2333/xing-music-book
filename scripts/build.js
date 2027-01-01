#!/usr/bin/env node
import fs from "fs";
import { spawn } from 'child_process'
import path from 'path'

console.log("正在读取要编译的文件");
const files = fs.readdirSync("src").filter(f => f.endsWith('.excl'));
console.log(`文件列表完成: ${files.length} 个文件`);

console.log("正在清除 dist")
fs.rmSync("dist/", { recursive: true, force: true })
fs.mkdirSync("dist")

let crt = 0
let max = files.length * 2

function pg() {
    return `[${((crt/max)*100).toFixed(2).padStart(6)}%]`
}

console.log("开始编译")
const startAt = new Date()
const promises = files.map((f) => new Promise((reslove, reject) => {
    const inFile = `src/${f}`
    const outFile = `dist/${path.basename(f, ".excl")}.xcl`
    const tag = `[${f}]`

    let errBuf = ""

    const child = spawn("node", ["node_modules/@linyun-host/excl/bin/excl.mjs", "compile", inFile, "-o", outFile])
    console.log(pg(), tag, "开始编译")
    child.stdout.on("data", (data) => {
        console.log(pg(), tag, "[stdout]", String(data).trim())
    })
    child.stderr.on("data", (data) => {
        errBuf += String(data)
        console.error(pg(), tag, "[stderr]", String(data).trim())
    })
    child.on("exit", (code, signal) => {
        crt++
        if (!signal && code == 0) {
            console.log(pg(), tag, "编译成功")
            let testErrBuf = ""
            const child = spawn("node", ["node_modules/@linyun-host/xcl/bin/xcl.mjs", "check", outFile])
            console.log(pg(), tag, "开始测试")
            child.stdout.on("data", (data) => {
                console.log(pg(), tag, "[stdout]", String(data).trim())
            })
            child.stderr.on("data", (data) => {
                testErrBuf += String(data)
                console.error(pg(), tag, "[stderr]", String(data).trim())
            })
            child.on("exit", (code, signal) => {
                crt++
                if (!signal && code == 0) {
                    console.log(pg(), tag, "编译和测试成功")
                    reslove("编译和测试成功")
                } else {
                    console.log(pg(), tag, "测试失败")
                    reject(`测试失败: code=${code ?? "?"}, signal=${signal ?? "NONE"}, stderr=${testErrBuf}`)
                }
            })
        } else {
            crt++
            console.log(pg(), tag, "编译失败")
            reject(`编译失败: code=${code ?? "?"}, signal=${signal ?? "NONE"}, stderr=${errBuf}`)
        }
    })
}))

Promise.allSettled(promises).then((res) => {
    const now = new Date()
    console.log(`编译完成，用时 ${now - startAt} ms`)
    let hasErr = false
    for (const i in res) {
        const r = res[i]
        const tag = `[${files[i]}]`
        if (r.status === 'rejected') {
            hasErr = true
            console.log(tag, r.reason.trim())
        }
    }
    if (hasErr) {
        console.log("有错误!")
        process.exit(1)
    } else {
        process.exit(0)
    }
}).catch(e => { throw e })