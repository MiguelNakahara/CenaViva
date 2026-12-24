<?php

namespace App\Enums;

enum UserType: string
{
    case CLIENT = 'customer';
    case ARTIST = 'artist';
    case VENUE = 'venue';
    case ADMIN = 'admin';
}
