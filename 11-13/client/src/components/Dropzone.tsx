import { useState, type DragEvent } from 'react';
import { formatNumber } from '../lib/format';
import { Icon, buttonClass } from './ui';

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const FILE_EXTENSIONS = ['.stl', '.obj', '.3mf'];

interface DropzoneProps {
  file: File | null;
  /** Файл отправляется на сервер */
  busy?: boolean;
  error: string | null;
  onFile: (file: File | null, error: string | null) => void;
}

function validate(file: File) {
  const name = file.name.toLowerCase();
  if (!FILE_EXTENSIONS.some((extension) => name.endsWith(extension))) return 'Подходят только файлы STL, OBJ и 3MF';
  if (file.size > MAX_FILE_SIZE) return 'Файл больше 100 МБ';
  return null;
}

export function Dropzone({ file, busy = false, error, onFile }: DropzoneProps) {
  const [dragging, setDragging] = useState(false);

  const accept = (next: File | undefined) => {
    if (!next) return;
    const problem = validate(next);
    onFile(problem ? null : next, problem);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  };

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center rounded-lg border-2 border-dashed px-6 py-5 text-center transition ${
          error ? 'border-red-600' : 'border-primary'
        } ${dragging ? 'bg-primary-light' : ''}`}
      >
        <Icon name={file ? 'deployed_code' : 'upload_file'} className="text-[32px] text-primary" />
        {file ? (
          <>
            <p className="mt-1 break-all text-[15px] font-semibold">{file.name}</p>
            <p className="mt-1 text-[13px] text-gray-600">{busy ? 'Загружаем на сервер…' : `${formatNumber(file.size / 1024 / 1024)} МБ`}</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-[15px] font-semibold">Перетащите модель сюда</p>
            <p className="mt-1 text-[13px] text-gray-600">STL, OBJ или 3MF, до 100 МБ</p>
          </>
        )}
        <label className={buttonClass(file ? 'outline' : 'primary', 'mt-2 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary/30')}>
          {file ? 'Заменить файл' : 'Выбрать файл'}
          <input
            type="file"
            accept={FILE_EXTENSIONS.join(',')}
            className="sr-only"
            onChange={(event) => {
              accept(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-[13px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
