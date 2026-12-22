import styles from './index.module.scss';

function Skeleton() {
  return (
    <div className={styles.container}>
      {Array.from({ length: 6 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- The placeholder rows never reorder.
        <div key={index} className={styles.shimmer} />
      ))}
    </div>
  );
}

export default Skeleton;
