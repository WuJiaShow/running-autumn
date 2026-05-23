# 1. 初始化這個資料夾，讓它變成 Git 專案
git init

# 2. 把資料夾內的所有檔案（html, css, js）全部打包準備上傳
git add .

# 3. 提交這次的修改說明
git commit -m "部署秋意控風版遊戲"

# 4. 強制將本地檔案推送到遠端 GitHub（請把下方網址換成你專案的網址）
# 註：這裡使用 -f 參數可以直接把線上完全空白的主分支蓋掉，非常適合修正剛建好的空儲存庫
git push -f https://github.com/你的帳號名稱/儲存庫名稱.git main
