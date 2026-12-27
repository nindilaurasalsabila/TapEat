import { useCallback, useEffect, useRef, useState } from "react";
import { Subject, of } from "rxjs";
import {
  debounceTime,
  distinctUntilChanged,
  switchMap,
} from "rxjs/operators";

export function useMenuSearch() {
  const [searchQuery, setSearchQuery] = useState("");

  const searchSubject = useRef<Subject<string> | null>(null);

  if (!searchSubject.current) {
    searchSubject.current = new Subject<string>();
  }

  const handleSearch = useCallback((value: string) => {
    searchSubject.current?.next(value);
  }, []);

  useEffect(() => {
    const subscription = searchSubject.current!
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((query) => of(query)),
      )
      .subscribe((query) => {
        setSearchQuery(query);
      });

    return () => {
      subscription.unsubscribe();
      searchSubject.current?.complete();
    };
  }, []);

  return {
    searchQuery,
    handleSearch,
  };
}