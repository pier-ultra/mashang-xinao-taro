// 预置示例：来自《生活里的 C++ 入门》教程（代码与教程原文一致）
// 由脚本生成挑选，全部示例已在 JSCPP 引擎中实测通过
export interface Example {
    name: string
    desc: string
    stdin: string
    code: string
}

export const EXAMPLES: Example[] = [
    {
        name: "Hello World",
        desc: "第一行代码：让电脑跟你打个招呼",
        stdin: "",
        code: "#include <iostream>\nusing namespace std;\nint main() {\n    cout << \"Hello, World!\" << endl;\n    return 0;\n}\n"
    },
    {
        name: "买铅笔找零",
        desc: "带 50 元买 5 支 3 元的铅笔，找零多少？",
        stdin: "",
        code: "// 《生活里的 C++ 入门》第 1 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int money = 50, price = 3, num = 5;   // 三个盒子\n    int change = money - price * num;      // 找零 = 带的钱 - 花的钱\n    cout << \"找零 \" << change << \" 元\" << endl;\n    return 0;\n}\n"
    },
    {
        name: "分糖果",
        desc: "23 颗糖分给 5 个人，每人几颗、剩几颗？",
        stdin: "",
        code: "// 《生活里的 C++ 入门》第 2 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int candy = 23, kids = 5;\n    cout << \"每人 \" << candy / kids << \" 颗，剩 \" << candy % kids << \" 颗\" << endl;\n    return 0;\n}\n"
    },
    {
        name: "存钱买玩具",
        desc: "每周存 15 元，几周能攒够 100 元买玩具？",
        stdin: "",
        code: "// 《生活里的 C++ 入门》第 6 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int save = 0, weeks = 0;            // 起点在循环外\n    while (save < 100) {                // 只要没攒够\n        save += 15;                     // 每周存15（让条件变化的那一步）\n        weeks++;                        // 周数加1\n    }\n    cout << weeks << \" 周后攒到 \" << save << \" 元\" << endl;\n    return 0;\n}\n"
    },
    {
        name: "九九乘法表",
        desc: "两层循环打印九九乘法表，循环进阶必会",
        stdin: "",
        code: "// 《生活里的 C++ 入门》第 8 课\n#include <iostream>\nusing namespace std;\nint main() {\n    for (int i = 1; i <= 9; i++) {\n        for (int j = 1; j <= i; j++) {\n            cout << j << \"×\" << i << \"=\" << i * j << \"\\t\";\n        }\n        cout << endl;\n    }\n    return 0;\n}\n"
    },
    {
        name: "鸡兔同笼",
        desc: "35 个头 94 条腿，鸡兔各有几只？经典枚举",
        stdin: "",
        code: "// 《生活里的 C++ 入门》第 10 课\n#include <iostream>\nusing namespace std;\nint main() {\n    int heads = 35, legs = 94;\n    for (int chicken = 0; chicken <= heads; chicken++) {   // 鸡从0试到35\n        int rabbit = heads - chicken;                       // 剩下的是兔\n        if (chicken * 2 + rabbit * 4 == legs) {             // 脚数对上了\n            cout << \"鸡 \" << chicken << \" 只，兔 \" << rabbit << \" 只\" << endl;\n            break;                                          // 找到就停\n        }\n    }\n    return 0;\n}\n"
    }
]
