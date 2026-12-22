import { C, INK, InkLine, InkSvg } from '@/components/illustration/ink';

/** Original chameleon on a branch, mid colour-change. Decorative unless given a label. */
export default function Chameleon({ label = '', className }: { label?: string; className?: string }) {
  const body = 'M96 128 C98 84 142 56 190 62 C206 40 236 34 252 50 C284 62 304 88 300 106 C296 122 268 128 248 126 C236 150 200 160 164 158 C130 158 98 152 96 128 Z';
  return (
    <InkSvg viewBox="0 0 340 240" label={label} className={className} wobble={4}>
      {(ids) => (
        <>
          {/* invisible: sizes the wobble filter to the whole drawing, or it clips the branch */}
          <rect width={340} height={240} fill="none" stroke="none" />
          <InkLine d="M10 196 C90 182 220 208 330 186" width={16} color={C.bark} />
          <path d="M296 190 C304 168 322 162 332 164 C332 180 316 192 296 190 Z" fill={C.green} />
          {/* tail, curled round itself */}
          <InkLine d="M108 136 C70 128 34 140 34 166 C34 188 64 192 72 174 C77 160 58 154 53 166" width={14} color={C.pink} />
          {/* far legs */}
          <InkLine d="M146 150 L134 172 L146 188" width={10} color={C.greenDark} />
          <InkLine d="M222 146 L240 168 L230 188" width={10} color={C.greenDark} />
          <path d={body} fill={C.green} />
          {/* the colours it is trying on */}
          <g stroke="none">
            <path d="M99 122 C104 88 136 66 166 62 C156 92 156 126 166 156 C130 158 98 152 99 122 Z" fill={C.pink} />
            <path d="M160 63 C176 60 186 61 194 63 C184 92 184 126 196 154 C186 157 176 157 164 156 C154 126 152 92 160 63 Z" fill={C.mustard} />
            <path d="M99 122 C100 140 118 152 164 156 C200 158 232 150 246 128 C200 140 140 142 99 122 Z" fill={`url(#${ids.dots})`} opacity={0.55} />
          </g>
          <path d={body} fill="none" />
          {/* near legs */}
          <InkLine d="M170 152 L164 172 L178 190" width={11} color={C.mustard} />
          <InkLine d="M206 148 L214 170 L202 190" width={11} color={C.green} />
          {/* turret eye, looking somewhere else entirely */}
          <circle cx="252" cy="82" r="19" fill={C.lavender} />
          <circle cx="252" cy="82" r="10" fill={C.cream} />
          <circle cx="256" cy="79" r="4.5" fill={INK} />
          <path d="M298 106 C284 112 270 113 258 110" fill="none" />
        </>
      )}
    </InkSvg>
  );
}
