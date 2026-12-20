export default function ShowImage({ src, alt, className }) {
  return (
    <img
      src={src}
      alt={alt}
      className={`mx-auto h-auto w-full object-contain ${className}`}
    />
  )
}
