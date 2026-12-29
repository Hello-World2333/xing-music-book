#!/usr/bin/bash
rm -f dist/*
mkdir -p dist
ERRORS=()
STARTAT=$(date +%s)

for f in src/*.excl; do
    o=dist/$(basename $f .excl).xcl
    echo "正在编译 $f"
    COMOUT=$(npx excl compile "$f" -o "$o" 2>&1)
    COMEXIT=$?
    if [ $COMEXIT -ne 0 ]; then
        ERRORS+="$f 编译失败(退出码=$COMEXIT): $COMOUT"
        echo "$f 编译失败，跳过测试"
    else
        echo "$f 编译成功"
        echo "正在测试 $o"
        TESTOUT=$(npx xcl check "$o" 2>&1)
        TESTEXIT=$?
        if [ $TESTEXIT -ne 0 ]; then
            ERRORS+="$f 测试失败(退出码=$TESTEXIT): $TESTOUT"
            echo "$o 测试失败"
        else
            echo "$o 测试成功"
        fi
        echo "$f 处理完成"
    fi
done

ENDAT=$(date +%s)
echo "所有文件处理完成(用时 $(($ENDAT - $STARTAT)) 秒)"
if [ ${#ERRORS[@]} -gt 0 ]; then
    echo "有错误!"
    for i in "${!ERRORS[@]}"; do
        echo "${ERRORS[$i]}"
    done
    exit 1
else
    echo "没有错误"
fi
