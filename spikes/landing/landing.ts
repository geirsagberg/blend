import { ball, box, curve, flush, glow, rod, surface } from "./geometry"

export const lamp = [2.52,2.12,-.82] as const
export function landing() {
  const cast=surface(0xbba999),stone=surface(0xb1a08d),iron=surface(0x63534a,.38,.76)
  const light=glow(0xffbb62,8)
  box(stone,[0,-.18,3.6],[9,.36,4.8],.015)
  for (let i=0;i<10;i++) box(stone,[0,-.16*(i+1)-.1,1.02-.36*i],[2.55,.2,.37],.013)
  box(stone,[0,-1.77,-3.5],[2.6,.34,2.2],.02)
  box(cast,[0,-1.32,-4.64],[3.1,1.24,.25],.022)
  box(stone,[0,-.68,-4.64],[3.19,.11,.33],.014)
  for(const x of [-1.4,1.4]) {
    box(cast,[x,-.56,-.6],[.24,1.3,4.03],.017,-Math.atan(.16/.36))
    box(cast,[x,-1.36,-3.5],[.24,1.32,2.2],.02)
    box(stone,[x,0,-3.51],[.24,0.1,2.14],.01).translate(0,-.67,0)
    const a=x*.86
    curve(iron,[[a,1,1.44],[a,1,1.23],[a,.96,1.1],[a,-.55,-2.31],[a,-.59,-2.5],[a,-.59,-4.4]],.032)
    box(stone,[x*1.7,-.23,-.64],[1.72,.46,3.7],.016)
    const px=x*1.2
    rod(iron,[px,0,-.84],[px,3.17,-.84],.061,.049,24)
    ball(iron,[px,3.19,-.84],[.079,.08,.079])
  }
  curve(surface(0xb9a58c),[[-1.68,3.05,-.84],[0,2.91,-.84],[1.68,3.05,-.84]],.011)
  box(cast,[-2.65,.26,-.02],[1.99,.52,1.94],.02)
  box(cast,[3.24,1,-.5],[.46,8,11])
  box(surface(0x346262),[2.97,1.14,.48],[.1,2.1,1.08],.012)
  box(stone,[2.9,.065,.48],[.41,.13,1.27],.01)
  ball(light,[...lamp],[.052,.113,.052])
  box(iron,[0,-1.04,-4.49],[.37,.21,.09],.02)
  box(light,[0,-1.05,-4.44],[.3,.11,.04],.01)
  flush()
}
