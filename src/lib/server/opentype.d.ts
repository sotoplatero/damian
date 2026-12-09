// The slice of opentype.js the scene renderer uses. The fork satori ships
// (`@shuding/opentype.js`) carries no types of its own.
declare module '@shuding/opentype.js' {
	export type GlyphOptions = { kerning?: boolean; letterSpacing?: number };
	export type Font = {
		getAdvanceWidth(text: string, fontSize: number, options?: GlyphOptions): number;
		getPath(
			text: string,
			x: number,
			y: number,
			fontSize: number,
			options?: GlyphOptions
		): { toPathData(decimalPlaces?: number): string };
	};
	export function parse(buffer: ArrayBuffer): Font;
}
