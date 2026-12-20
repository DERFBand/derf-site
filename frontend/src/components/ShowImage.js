export default function ShowImage({ src, alt, className }) {
  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain ${className}`}
    />
  )
}
