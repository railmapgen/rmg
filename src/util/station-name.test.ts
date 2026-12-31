import { parseStationName, stationNameLabel, stripStationNameMarkup } from './station-name';

describe('parseStationName', () => {
    it('returns a plain name as a single non-superscript segment', () => {
        expect(parseStationName('Tiyu Xilu')).toEqual([{ text: 'Tiyu Xilu', superscript: false }]);
        expect(parseStationName('')).toEqual([]);
    });

    it('parses an ordinal suffix superscript', () => {
        expect(parseStationName('Jianshe 6^{th} Road')).toEqual([
            { text: 'Jianshe 6', superscript: false },
            { text: 'th', superscript: true },
            { text: ' Road', superscript: false },
        ]);
    });

    it('parses free-text and multiple superscripts', () => {
        expect(parseStationName('^{A} Foo^{bar baz} 1^{st}')).toEqual([
            { text: 'A', superscript: true },
            { text: ' Foo', superscript: false },
            { text: 'bar baz', superscript: true },
            { text: ' 1', superscript: false },
            { text: 'st', superscript: true },
        ]);
    });

    it('keeps malformed markup literally', () => {
        expect(parseStationName('Jianshe 6^{} Road')).toEqual([{ text: 'Jianshe 6^{} Road', superscript: false }]);
        expect(parseStationName('Jianshe 6^{th Road')).toEqual([{ text: 'Jianshe 6^{th Road', superscript: false }]);
        expect(parseStationName('A^B }C')).toEqual([{ text: 'A^B }C', superscript: false }]);
    });

    it('still parses a well-formed superscript after a malformed one', () => {
        expect(parseStationName('A^{} B^{x}')).toEqual([
            { text: 'A^{} B', superscript: false },
            { text: 'x', superscript: true },
        ]);
    });

    it('does not nest: the first closing brace ends the superscript', () => {
        expect(parseStationName('A^{b^{c}d}')).toEqual([
            { text: 'A', superscript: false },
            { text: 'b^{c', superscript: true },
            { text: 'd}', superscript: false },
        ]);
    });
});

describe('stripStationNameMarkup', () => {
    it('removes superscript markup but keeps the text', () => {
        expect(stripStationNameMarkup('Jianshe 6^{th} Road')).toBe('Jianshe 6th Road');
        expect(stripStationNameMarkup('Tiyu Xilu')).toBe('Tiyu Xilu');
        expect(stripStationNameMarkup(undefined)).toBe('');
    });

    it('turns the line-break marker into a space', () => {
        expect(stripStationNameMarkup('Guangzhou Baiyun\\Railway Station')).toBe('Guangzhou Baiyun Railway Station');
        expect(stripStationNameMarkup('Guangzhou Baiyun\\ Railway  Station')).toBe('Guangzhou Baiyun Railway Station');
        expect(stripStationNameMarkup('\\Jianshe 6^{th}\\Road\\')).toBe('Jianshe 6th Road');
    });
});

describe('stationNameLabel', () => {
    it('joins Chinese and English names without markup', () => {
        expect(stationNameLabel({ zh: '建设六马路', en: 'Jianshe 6^{th} Road' })).toBe('建设六马路/Jianshe 6th Road');
        expect(stationNameLabel({ zh: '广州白云站', en: 'Guangzhou Baiyun\\Railway Station' })).toBe(
            '广州白云站/Guangzhou Baiyun Railway Station'
        );
        expect(stationNameLabel(undefined)).toBe('/');
    });
});
