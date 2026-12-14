/*
 * std::string 支持（教学常用子集）
 *
 * 内部表示：string 类的 members["chars"] 是一个 char 元素数组（Variable[]），
 * 与 JSCPP 内置 C 字符串（char 数组）的表示保持一致，便于 c_str() 与 getStringFromCharArray 复用。
 *
 * 支持特性：
 *   - 构造：string s;  string s = "abc";  string s2 = s;（值拷贝）
 *   - 赋值：= +=（右操作数为 string 或 "char*"）
 *   - 拼接：+ （string+string、string+"char*"、"char*"+string）
 *   - 比较：== != < > <= >=（同上三种组合）
 *   - 下标：s[i]（可读写）
 *   - 方法：size length empty clear at substr find c_str push_back
 *           append compare insert erase
 *   - IO  ：cout << s;  cin >> s;
 *   - 全局：to_string(int/long/double)
 */
import { CRuntime, Variable } from "../rt";

const _cmpJs = (a: string, b: string) => (a < b ? -1 : (a > b ? 1 : 0));

export = {
    load(rt: CRuntime) {
        // 注册 string 类；内部唯一成员 chars 是 char 数组（初始为空）
        const strType = rt.newClass("string", [
            { name: "chars", type: rt.arrayPointerType(rt.charTypeLiteral, 0) }
        ]);
        rt.types[rt.getTypeSignature(strType)].father = "object";

        const pchar = rt.normalPointerType(rt.charTypeLiteral);
        // 含非 ASCII 字符的字面量会被 JSCPP 判为 wchar_t 数组（{!(wchar_t)}），需要孪生重载
        const pwchar = rt.normalPointerType(rt.primitiveType("wchar_t"));
        const intT = rt.intTypeLiteral;
        const boolT = rt.boolTypeLiteral;
        const voidT = rt.voidTypeLiteral;

        // ---------- 内部小工具 ----------
        // string 内部：members["chars"] 是 char 元素数组（Variable[]）
        const _getChars = (s: Variable): Variable[] => ((s.v as any).members["chars"]).v.target;

        const _toJs = (s: Variable): string => _getChars(s).map(c => String.fromCharCode(c.v as number)).join("");

        // 直接构造 char 元素变量：中文等 BMP 字符超出 char 范围，
        // 走 rt.val 会触发溢出检查，这里按同形对象直存码点（cout/比较均按码点处理）
        const _charVal = (code: number): Variable => ({ t: rt.charTypeLiteral, v: code, left: false });

        // 用 JS 字符串重建 string 变量内部数组（原地替换，变量身份不变）
        const _setJs = (s: Variable, js: string) => {
            ((s.v as any).members["chars"]).v.target = js.split("").map(c => _charVal(c.charCodeAt(0)));
        };

        // 新建一个 string 变量
        const _mk = (js: string): Variable => {
            const v = rt.defaultValue(strType, true);
            _setJs(v, js);
            return v;
        };

        // 右操作数统一转成 JS 字符串（string 或 char*）
        const _strOf = (v: Variable): string => {
            if (rt.isClassType(v.t)) {
                return _toJs(v);
            }
            if (rt.isStringType(v)) {
                return rt.getStringFromCharArray(v as any);
            }
            rt.raiseException("cannot convert " + rt.makeTypeString(v.t) + " to string");
        };

        const _checkIndex = (s: Variable, i: number, where: string) => {
            if ((i < 0) || (i > _getChars(s).length)) {
                rt.raiseException(where + ": index " + i + " out of range (size " + _getChars(s).length + ")");
            }
        };

        // ---------- 下标 ----------
        rt.types[rt.getTypeSignature(strType)].handlers["o([])"] = {
            default(rt, s: Variable, i) {
                const idx = rt.cast(intT, i).v;
                const chars = _getChars(s);
                if ((idx < 0) || (idx >= chars.length)) {
                    rt.raiseException("string index out of range: " + idx + " (size " + chars.length + ")");
                }
                // 返回内部数组元素本体（同一 JS 引用），赋值 s[i]='x' 即写回
                const ret = chars[idx];
                ret.left = true;
                return ret;
            }
        };

        // ---------- 赋值 = += ----------
        const _assign = (rt: CRuntime, l: Variable, r: Variable) => {
            if (!l.left) {
                rt.raiseException(rt.makeValString(l) + " is not a left value");
            }
            _setJs(l, _strOf(r));
            return l;
        };
        rt.regOperator(_assign, strType, "=", [strType], strType);
        rt.regOperator(_assign, strType, "=", [pchar], strType);
        rt.regOperator(_assign, strType, "=", [pwchar], strType);

        const _append = (rt: CRuntime, l: Variable, r: Variable) => {
            if (!l.left) {
                rt.raiseException(rt.makeValString(l) + " is not a left value");
            }
            _setJs(l, _toJs(l) + _strOf(r));
            return l;
        };
        rt.regOperator(_append, strType, "+=", [strType], strType);
        rt.regOperator(_append, strType, "+=", [pchar], strType);
        rt.regOperator(_append, strType, "+=", [pwchar], strType);

        // ---------- 拼接 + ----------
        const _concat = (rt: CRuntime, a: Variable, b: Variable) => _mk(_strOf(a) + _strOf(b));
        rt.regOperator(_concat, strType, "+", [strType], strType);
        rt.regOperator(_concat, strType, "+", [pchar], strType);
        rt.regOperator(_concat, strType, "+", [pwchar], strType);

        // 单字符操作数：+= 'x'、+ 'x'（s[i] 可能是超出 char 范围的中文码点，直读 v 不走 cast 校验）
        const _charCodeOf = (r: Variable): number => (rt.isCharType(r.t) ? (r.v as number) : rt.cast(rt.charTypeLiteral, r).v);
        const _appendChar = (rt: CRuntime, l: Variable, r: Variable) => {
            if (!l.left) {
                rt.raiseException(rt.makeValString(l) + " is not a left value");
            }
            _setJs(l, _toJs(l) + String.fromCharCode(_charCodeOf(r)));
            return l;
        };
        rt.regOperator(_appendChar, strType, "+=", [rt.charTypeLiteral], strType);
        const _concatChar = (rt: CRuntime, a: Variable, b: Variable) => _mk(_toJs(a) + String.fromCharCode(_charCodeOf(b)));
        rt.regOperator(_concatChar, strType, "+", [rt.charTypeLiteral], strType);
        // "char*" 在左边：注册到通用指针表，精确签名优先于内置指针算术
        const _concatLeft = (rt: CRuntime, a: Variable, b: Variable) => {
            // 校验左侧确实是 char 指针/数组，避免 int* 误入
            if (!rt.isStringType(a)) {
                rt.raiseException("cannot add " + rt.makeTypeString(a.t) + " and string");
            }
            return _mk(rt.getStringFromCharArray(a as any) + _strOf(b));
        };
        rt.regFunc(_concatLeft, "pointer_array" as any, "o(+)", [strType], strType);
        rt.regFunc(_concatLeft, "pointer_normal" as any, "o(+)", [strType], strType);

        // ---------- 比较 == != < > <= >= ----------
        const _compareOps: [string, (c: number) => boolean][] = [
            ["==", c => c === 0],
            ["!=", c => c !== 0],
            ["<", c => c < 0],
            [">", c => c > 0],
            ["<=", c => c <= 0],
            [">=", c => c >= 0]
        ];
        for (const [op, test] of _compareOps) {
            const onStr = (rt: CRuntime, a: Variable, b: Variable) => rt.val(boolT, test(_cmpJs(_toJs(a), _strOf(b))));
            rt.regOperator(onStr, strType, op, [strType], boolT);
            rt.regOperator(onStr, strType, op, [pchar], boolT);
            rt.regOperator(onStr, strType, op, [pwchar], boolT);
            const onCharPtr = (rt: CRuntime, a: Variable, b: Variable) => {
                if (!rt.isStringType(a)) {
                    rt.raiseException("cannot compare " + rt.makeTypeString(a.t) + " with string");
                }
                return rt.val(boolT, test(_cmpJs(rt.getStringFromCharArray(a as any), _strOf(b))));
            };
            rt.regFunc(onCharPtr, "pointer_array" as any, "o(" + op + ")", [strType], boolT);
            rt.regFunc(onCharPtr, "pointer_normal" as any, "o(" + op + ")", [strType], boolT);
        }

        // ---------- 成员方法 ----------
        // 带整型形参的方法：int 与 unsigned int 各注册一份。
        // JSCPP 把整数字面量求值为 unsigned int，签名必须精确命中，
        // 否则会进入重载遍历（char* 与 string 两个重载会互相歧义）。
        const uintT = rt.unsignedintTypeLiteral;
        const regM = (f: (rt: CRuntime, ...args: any[]) => any, name: string, argTypes: any[], retType: any) => {
            rt.regFunc(f, strType, name, argTypes, retType);
            const u = argTypes.map(t => (t === intT) ? uintT : t);
            if (u.some(t => t === uintT)) {
                rt.regFunc(f, strType, name, u, retType);
            }
        };

        rt.regFunc((rt, s: Variable) => rt.val(intT, _getChars(s).length), strType, "size", [], intT);
        rt.regFunc((rt, s: Variable) => rt.val(intT, _getChars(s).length), strType, "length", [], intT);
        rt.regFunc((rt, s: Variable) => rt.val(boolT, _getChars(s).length === 0), strType, "empty", [], boolT);
        rt.regFunc((rt, s: Variable) => { _setJs(s, ""); }, strType, "clear", [], voidT);

        regM((rt, s: Variable, i) => {
            const idx = rt.cast(intT, i).v;
            _checkIndex(s, idx, "at");
            return _getChars(s)[idx];
        }, "at", [intT], rt.charTypeLiteral);

        rt.regFunc((rt, s: Variable, c) => {
            _getChars(s).push(_charVal(rt.cast(rt.charTypeLiteral, c).v));
        }, strType, "push_back", [rt.charTypeLiteral], voidT);

        rt.regFunc(_append, strType, "append", [strType], strType);
        rt.regFunc(_append, strType, "append", [pchar], strType);
        rt.regFunc(_append, strType, "append", [pwchar], strType);

        rt.regFunc((rt, s: Variable) => _getChars(s), strType, "c_str", [], pchar);

        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _cmpJs(_toJs(s), _strOf(b))), strType, "compare", [strType], intT);
        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _cmpJs(_toJs(s), _strOf(b))), strType, "compare", [pchar], intT);
        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _cmpJs(_toJs(s), _strOf(b))), strType, "compare", [pwchar], intT);

        // substr(pos[, len])
        regM((rt, s: Variable, pos: any) => {
            const p = rt.cast(intT, pos).v;
            _checkIndex(s, p, "substr");
            return _mk(_toJs(s).substring(p));
        }, "substr", [intT], strType);
        regM((rt, s: Variable, pos: any, len: any) => {
            const p = rt.cast(intT, pos).v;
            const n = rt.cast(intT, len).v;
            _checkIndex(s, p, "substr");
            return _mk(_toJs(s).substr(p, n));
        }, "substr", [intT, intT], strType);

        // find：返回首次出现位置，找不到返回 -1（C++ 标准是 npos，教学上 -1 更直观）
        const _find = (hay: string, needle: string, from: number) => hay.indexOf(needle, from);
        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _find(_toJs(s), _strOf(b), 0)), strType, "find", [strType], intT);
        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _find(_toJs(s), _strOf(b), 0)), strType, "find", [pchar], intT);
        rt.regFunc((rt, s: Variable, b: Variable) => rt.val(intT, _find(_toJs(s), _strOf(b), 0)), strType, "find", [pwchar], intT);
        regM((rt, s: Variable, b: Variable, pos) => {
            return rt.val(intT, _find(_toJs(s), _strOf(b), rt.cast(intT, pos).v));
        }, "find", [strType, intT], intT);
        regM((rt, s: Variable, b: Variable, pos) => {
            return rt.val(intT, _find(_toJs(s), _strOf(b), rt.cast(intT, pos).v));
        }, "find", [pchar, intT], intT);
        regM((rt, s: Variable, b: Variable, pos) => {
            return rt.val(intT, _find(_toJs(s), _strOf(b), rt.cast(intT, pos).v));
        }, "find", [pwchar, intT], intT);

        // insert(pos, str) / erase(pos[, len])
        const _insert = (rt: CRuntime, s: Variable, pos: any, b: Variable) => {
            const p = rt.cast(intT, pos).v;
            _checkIndex(s, p, "insert");
            const js = _toJs(s);
            _setJs(s, js.slice(0, p) + _strOf(b) + js.slice(p));
            return s;
        };
        regM(_insert, "insert", [intT, strType], strType);
        regM(_insert, "insert", [intT, pchar], strType);
        regM(_insert, "insert", [intT, pwchar], strType);

        const _erase = (rt: CRuntime, s: Variable, pos: any, len?: any) => {
            const p = rt.cast(intT, pos).v;
            _checkIndex(s, p, "erase");
            const js = _toJs(s);
            const n = (len != null) ? rt.cast(intT, len).v : js.length - p;
            _setJs(s, js.slice(0, p) + js.slice(p + n));
            return s;
        };
        regM(_erase, "erase", [intT], strType);
        regM(_erase, "erase", [intT, intT], strType);

        // ---------- 转换构造：char* / char[] → string（支持 string s = "abc";） ----------
        const _fromCharPtr = (rt: CRuntime, v: Variable) => _mk(rt.getStringFromCharArray(v as any));
        rt.regFunc(_fromCharPtr, "pointer" as any, "o([string])", [pchar], strType);
        rt.regFunc(_fromCharPtr, "pointer" as any, "o([string])", [pwchar], strType);

        // ---------- IO：cout << s; cin >> s; ----------
        // cin/cout 由 iostream 注册；这里双向兼容两种 include 顺序
        const coutVar = rt.scope[0].variables["cout"];
        if (coutVar != null) {
            rt.regOperator((rt, _cout, s: Variable) => {
                (_cout.v as any).ostream.write(_toJs(s));
                return _cout;
            }, coutVar.t, "<<", [strType], coutVar.t);
        }
        const cinVar = rt.scope[0].variables["cin"];
        if (cinVar != null) {
            rt.regOperator((rt, _cin, s: Variable) => {
                if (!(s as any).left) {
                    rt.raiseException("only left value can be used as storage");
                }
                let b = (_cin.v as any).buf as string;
                (_cin.v as any).eofbit = b.length === 0;
                b = b.replace(/^\s+/, "");
                const m = /^\S+/.exec(b);
                (_cin.v as any).failbit = (m == null);
                if (m != null) {
                    _setJs(s, m[0]);
                    (_cin.v as any).buf = b.substring(m[0].length);
                }
                return _cin;
            }, cinVar.t, ">>", [strType], cinVar.t);
        }

        // ---------- 全局 to_string ----------
        // 只注册 double 形参一个版本：JSCPP 的重载解析无"精确匹配优先"，
        // 注册多个数值重载会互相歧义；double 形参可同时接收 int/long/double。
        // 注意全局函数约定：handler 第一个参数是 _this（cmath 同款写法）
        const _toStr = (rt: CRuntime, _this: any, v: Variable) => _mk((v.v as number).toString());
        rt.regFunc(_toStr, "global", "to_string", [rt.doubleTypeLiteral], strType);
    }
};
