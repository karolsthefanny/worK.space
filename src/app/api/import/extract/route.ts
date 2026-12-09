import { NextResponse } from 'next/server';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';

export const runtime = 'nodejs';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Nenhum arquivo enviado.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Arquivo excede o limite de 10 MB.' },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const arrayBuffer = await file.arrayBuffer();

    if (ext === 'docx') {
      const buffer = Buffer.from(arrayBuffer);
      const [htmlResult, rawResult] = await Promise.all([
        mammoth.convertToHtml({ buffer }),
        mammoth.extractRawText({ buffer }),
      ]);
      return NextResponse.json({
        html: htmlResult.value ?? '',
        text: rawResult.value ?? '',
      });
    }

    if (ext === 'pdf') {
      const { text } = await extractText(new Uint8Array(arrayBuffer), {
        mergePages: true,
      });
      return NextResponse.json({ html: '', text: text ?? '' });
    }

    return NextResponse.json(
      { error: 'Extensao nao suportada nesta rota. Use .docx ou .pdf.' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Erro ao extrair conteudo do documento: ${err.message}`
            : 'Erro ao processar documento.',
      },
      { status: 500 }
    );
  }
}
